import { Injectable } from '@nestjs/common';
import { PasarelaNoDisponible } from '../../pagos/pasarela';
import { PagosService } from '../../pagos/pagos.service';
import { CobroNoDisponible, Cobros } from '../aplicacion/puertos/cobros';

// Adaptador del puerto Cobros: usa el contexto Pagos y traduce sus errores al lenguaje de Inscripción.
@Injectable()
export class CobrosConPagos implements Cobros {
  constructor(private readonly pagos: PagosService) {}

  async cobrar(estudianteId: string, monto: number, glosa: string, gestion: string, idempotencia: string) {
    try {
      return await this.pagos.cobrar(estudianteId, monto, glosa, gestion, idempotencia);
    } catch (error) {
      if (error instanceof PasarelaNoDisponible) {
        throw new CobroNoDisponible(error.message);
      }
      throw error;
    }
  }
}
