import { Inject, Injectable } from '@nestjs/common';
import { HISTORIAL, HistorialAcademico } from '../../historial/aplicacion/historial-academico';
import { LectorKardex } from '../aplicacion/puertos/lector-kardex';

// Adaptador: los prerrequisitos se validan con el historial académico, ya traducido por la ACL.
@Injectable()
export class KardexDesdeHistorial implements LectorKardex {
  constructor(@Inject(HISTORIAL) private readonly historial: HistorialAcademico) {}

  async siglasAprobadas(codigoEstudiante: string): Promise<string[]> {
    return (await this.historial.kardexDe(codigoEstudiante)).siglasAprobadas();
  }
}
