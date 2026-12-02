import { DatosDeInscripcion } from '../../dominio/inscripcion-de-gestion';

// Puerto: dónde se guardan las inscripciones. Lo define el núcleo, con sus propias palabras;
// los adaptadores (JSON, SQLite) lo implementan.
export const REPO_INSCRIPCIONES = 'REPO_INSCRIPCIONES';

export interface RepoInscripciones {
  buscar(id: string): DatosDeInscripcion | undefined;
  deEstudiante(estudianteId: string, gestion: string): DatosDeInscripcion | undefined;
  deLaGestion(gestion: string): DatosDeInscripcion[];
  inscritosPorParalelo(gestion: string): Map<string, number>;
  agregar(inscripcion: DatosDeInscripcion): void;
  actualizar(inscripcion: DatosDeInscripcion): void;
}
