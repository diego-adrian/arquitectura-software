import { Kardex } from '../dominio/kardex';

// Puerto: el historial académico, ya en el lenguaje de Cupo. Lo usan el kardex y los prerrequisitos.
export const HISTORIAL = 'HISTORIAL';

export interface HistorialAcademico {
  kardexDe(codigoEstudiante: string): Promise<Kardex>;
}
