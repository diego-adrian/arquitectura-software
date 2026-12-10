import { DatabaseSync } from 'node:sqlite';
import { RepoInscripciones } from '../aplicacion/puertos/repo-inscripciones';
import { DatosDeInscripcion } from '../dominio/inscripcion-de-gestion';

// Adaptador: guarda las inscripciones en SQLite (node:sqlite viene incluido en Node 24).
// Cada fila guarda la inscripción completa en JSON, más las columnas por las que se busca.
export class InscripcionesSqliteRepositorio implements RepoInscripciones {
  private readonly db: DatabaseSync;

  constructor(archivo: string) {
    this.db = new DatabaseSync(archivo);
    this.db.exec(`CREATE TABLE IF NOT EXISTS inscripciones (
      id            TEXT PRIMARY KEY,
      estudiante_id TEXT NOT NULL,
      gestion       TEXT NOT NULL,
      datos         TEXT NOT NULL
    )`);
  }

  private aDatos(fila: unknown): DatosDeInscripcion {
    return JSON.parse((fila as { datos: string }).datos);
  }

  buscar(id: string) {
    const fila = this.db.prepare('SELECT datos FROM inscripciones WHERE id = ?').get(id);
    return fila ? this.aDatos(fila) : undefined;
  }

  deEstudiante(estudianteId: string, gestion: string) {
    const fila = this.db.prepare('SELECT datos FROM inscripciones WHERE estudiante_id = ? AND gestion = ?').get(estudianteId, gestion);
    return fila ? this.aDatos(fila) : undefined;
  }

  deLaGestion(gestion: string) {
    return this.db.prepare('SELECT datos FROM inscripciones WHERE gestion = ? ORDER BY rowid').all(gestion).map((f) => this.aDatos(f));
  }

  inscritosPorParalelo(gestion: string): Map<string, number> {
    const filas = this.db
      .prepare(
        `SELECT p.value AS paralelo, COUNT(*) AS inscritos
           FROM inscripciones i, json_each(i.datos, '$.paralelos') p
          WHERE i.gestion = ?
          GROUP BY p.value`,
      )
      .all(gestion) as { paralelo: string; inscritos: number }[];
    return new Map(filas.map((f) => [f.paralelo, Number(f.inscritos)]));
  }

  agregar(inscripcion: DatosDeInscripcion): void {
    this.db
      .prepare('INSERT INTO inscripciones (id, estudiante_id, gestion, datos) VALUES (?, ?, ?, ?)')
      .run(inscripcion.id, inscripcion.estudianteId, inscripcion.gestion, JSON.stringify(inscripcion));
  }

  // Atómica incluso entre procesos: BEGIN IMMEDIATE toma el candado de escritura de la base.
  reservar(inscripcion: DatosDeInscripcion, verificar: (inscritos: Map<string, number>) => void): void {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      verificar(this.inscritosPorParalelo(inscripcion.gestion));
      this.agregar(inscripcion);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  eliminar(id: string): void {
    this.db.prepare('DELETE FROM inscripciones WHERE id = ?').run(id);
  }

  actualizar(inscripcion: DatosDeInscripcion): void {
    this.db.prepare('UPDATE inscripciones SET datos = ? WHERE id = ?').run(JSON.stringify(inscripcion), inscripcion.id);
  }
}
