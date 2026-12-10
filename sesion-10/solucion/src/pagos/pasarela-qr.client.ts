import { Cobro, PasarelaNoDisponible, PasarelaPago } from './pasarela';

// El detalle: el cliente HTTP de la pasarela de pago QR del banco.
// Nunca espera más de `timeoutMs`: un banco lento no puede dejar colgada una inscripción.
export class PasarelaQrClient implements PasarelaPago {
  private url = process.env.PASARELA_URL || 'http://localhost:4002';

  constructor(private readonly timeoutMs = Number(process.env.PASARELA_TIMEOUT_MS ?? 1000)) {}

  async cobrar(monto: number, glosa: string, idempotencia: string): Promise<Cobro> {
    let respuesta: Response;
    try {
      respuesta = await fetch(`${this.url}/cobros`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ monto, glosa, idempotencia }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      if ((error as Error).name === 'TimeoutError') {
        throw new PasarelaNoDisponible(`La pasarela no respondió en ${this.timeoutMs} ms`, false);
      }
      throw new PasarelaNoDisponible('No se pudo conectar con la pasarela', true);
    }
    if (respuesta.status >= 500) {
      throw new PasarelaNoDisponible(`La pasarela respondió ${respuesta.status}`, true);
    }
    if (!respuesta.ok) {
      throw new Error(`La pasarela rechazó el cobro (${respuesta.status})`);
    }
    return respuesta.json();
  }
}
