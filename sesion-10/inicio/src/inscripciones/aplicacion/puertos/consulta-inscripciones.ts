import { DatosDeInscripcion } from '../../dominio/inscripcion-de-gestion';

// API pública de Inscripción para otros contextos: SOLO LECTURA.
// Nadie fuera de Inscripción puede agregar ni cambiar inscripciones.
export const CONSULTA_INSCRIPCIONES = 'CONSULTA_INSCRIPCIONES';

export interface ConsultaDeInscripciones {
  deLaGestion(gestion: string): DatosDeInscripcion[];
  inscritosPorParalelo(gestion: string): Map<string, number>;
}
