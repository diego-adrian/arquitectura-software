// Puerto: lo que la inscripción necesita saber del historial académico.
export const LECTOR_KARDEX = 'LECTOR_KARDEX';

export interface LectorKardex {
  // Siglas de las materias aprobadas o convalidadas, en el formato de Cupo (p. ej. "SIS-111")
  siglasAprobadas(codigoEstudiante: string): Promise<string[]>;
}
