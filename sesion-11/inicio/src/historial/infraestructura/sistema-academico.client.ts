import { Injectable, ServiceUnavailableException } from '@nestjs/common';

// Capa de datos: trae el kardex del sistema académico legado, tal como lo entrega (CSV).
// No traduce nada: de eso se encarga la capa anticorrupción.
// Nunca espera más de LEGADO_TIMEOUT_MS (2 s por defecto): si el legado no responde, se dice claro.
@Injectable()
export class SistemaAcademicoClient {
  private readonly timeoutMs = Number(process.env.LEGADO_TIMEOUT_MS ?? 2000);

  async kardexCsv(codigoDelLegado: string): Promise<string> {
    const url = process.env.LEGADO_URL || 'http://localhost:4001';
    try {
      const respuesta = await fetch(`${url}/sia/kardex?cod=${codigoDelLegado}`, { signal: AbortSignal.timeout(this.timeoutMs) });
      return await respuesta.text();
    } catch {
      throw new ServiceUnavailableException('El sistema académico no responde. Intenta de nuevo en unos minutos.');
    }
  }
}
