import { Injectable } from '@nestjs/common';
import { escribirJson, leerJson } from '../../persistencia/archivos-json';
import { RepoInscripciones } from '../aplicacion/puertos/repo-inscripciones';
import { DatosDeInscripcion } from '../dominio/inscripcion-de-gestion';

// Adaptador: guarda las inscripciones en datos/inscripciones.json.
@Injectable()
export class InscripcionesJsonRepositorio implements RepoInscripciones {
  private todas(): DatosDeInscripcion[] {
    return leerJson('inscripciones.json');
  }

  buscar(id: string) {
    return this.todas().find((i) => i.id === id);
  }

  deEstudiante(estudianteId: string, gestion: string) {
    return this.todas().find((i) => i.estudianteId === estudianteId && i.gestion === gestion);
  }

  deLaGestion(gestion: string) {
    return this.todas().filter((i) => i.gestion === gestion);
  }

  // paraleloId -> cuántas inscripciones de la gestión lo incluyen
  inscritosPorParalelo(gestion: string): Map<string, number> {
    const conteo = new Map<string, number>();
    for (const inscripcion of this.deLaGestion(gestion)) {
      for (const id of inscripcion.paralelos) {
        conteo.set(id, (conteo.get(id) ?? 0) + 1);
      }
    }
    return conteo;
  }

  agregar(inscripcion: DatosDeInscripcion): void {
    const inscripciones = this.todas();
    inscripciones.push(inscripcion);
    escribirJson('inscripciones.json', inscripciones);
  }

  actualizar(inscripcion: DatosDeInscripcion): void {
    const inscripciones = this.todas().map((i) => (i.id === inscripcion.id ? inscripcion : i));
    escribirJson('inscripciones.json', inscripciones);
  }
}
