// La abstracción de una pasarela de pago: PagosService depende de esto, no del banco.
export const PASARELA = 'PASARELA';

export interface Cobro {
  id: string;
  estado: string;
  monto: number;
}

export interface PasarelaPago {
  // `idempotencia`: la misma clave = el mismo cobro. Reintentar con la misma clave nunca cobra dos veces.
  cobrar(monto: number, glosa: string, idempotencia: string): Promise<Cobro>;
}

// La pasarela no respondió o respondió que no está disponible. No es culpa del estudiante.
//   reintentable = true  -> la pasarela dijo "no" (503) o no se pudo conectar: probar otra vez es seguro
//   reintentable = false -> se cortó por tiempo: el cobro podría estar en curso, no se reintenta ahora
export class PasarelaNoDisponible extends Error {
  constructor(
    mensaje: string,
    readonly reintentable: boolean,
  ) {
    super(mensaje);
    this.name = 'PasarelaNoDisponible';
  }
}
