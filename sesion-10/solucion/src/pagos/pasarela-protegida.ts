import { Cobro, PasarelaNoDisponible, PasarelaPago } from './pasarela';

export interface OpcionesDeProteccion {
  maxSimultaneos: number; // compartimento: cuántos cobros a la vez, como máximo
  reintentos: number; // cuántas veces más se intenta si la pasarela dijo "no disponible"
  esperaBaseMs: number; // espera antes del primer reintento (se duplica en cada uno)
  umbralDeFallas: number; // disyuntor: cuántas fallas seguidas lo abren
  enfriamientoMs: number; // disyuntor: cuánto tiempo queda abierto
  ahora?: () => number; // reloj (las pruebas lo controlan)
}

// DECORADOR DE RESILIENCIA alrededor de la pasarela real. Implementa el mismo puerto (PasarelaPago).
//   Compartimento (bulkhead): como máximo N cobros a la vez; los demás esperan su turno.
//     Así un banco lento no se queda con todas las conexiones de Cupo.
//   Reintento con espera creciente: solo si la falla es reintentable (y es seguro por la clave de idempotencia).
//   Disyuntor (circuit breaker): tras K fallas seguidas deja de llamar al banco un rato y falla de inmediato.
//     Al terminar el enfriamiento deja pasar una llamada de prueba (semiabierto): si sale bien, se cierra.
export class PasarelaProtegida implements PasarelaPago {
  private enCurso = 0;
  private readonly enEspera: (() => void)[] = [];
  private fallasSeguidas = 0;
  private abiertoHasta = 0;

  constructor(
    private readonly real: PasarelaPago,
    private readonly opciones: OpcionesDeProteccion,
  ) {}

  private ahora(): number {
    return (this.opciones.ahora ?? Date.now)();
  }

  get estado(): 'cerrado' | 'abierto' | 'semiabierto' {
    if (this.fallasSeguidas < this.opciones.umbralDeFallas) return 'cerrado';
    return this.ahora() < this.abiertoHasta ? 'abierto' : 'semiabierto';
  }

  async cobrar(monto: number, glosa: string, idempotencia: string): Promise<Cobro> {
    if (this.estado === 'abierto') {
      throw new PasarelaNoDisponible('La pasarela está fuera de servicio por un momento (disyuntor abierto)', true);
    }
    await this.entrar();
    try {
      return await this.conReintentos(() => this.real.cobrar(monto, glosa, idempotencia));
    } finally {
      this.salir();
    }
  }

  private async conReintentos(intentar: () => Promise<Cobro>): Promise<Cobro> {
    for (let intento = 0; ; intento++) {
      try {
        const cobro = await intentar();
        this.fallasSeguidas = 0;
        return cobro;
      } catch (error) {
        if (!(error instanceof PasarelaNoDisponible)) throw error; // un rechazo del banco no es una falla del banco
        this.fallasSeguidas++;
        if (this.fallasSeguidas >= this.opciones.umbralDeFallas) {
          this.abiertoHasta = this.ahora() + this.opciones.enfriamientoMs;
          throw error;
        }
        if (!error.reintentable || intento >= this.opciones.reintentos) throw error;
        await new Promise((listo) => setTimeout(listo, this.opciones.esperaBaseMs * 2 ** intento));
      }
    }
  }

  private entrar(): Promise<void> {
    if (this.enCurso < this.opciones.maxSimultaneos) {
      this.enCurso++;
      return Promise.resolve();
    }
    return new Promise((listo) => this.enEspera.push(() => (this.enCurso++, listo())));
  }

  private salir(): void {
    this.enCurso--;
    this.enEspera.shift()?.();
  }
}
