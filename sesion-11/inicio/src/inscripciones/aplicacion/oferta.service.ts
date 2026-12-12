import { Inject, Injectable } from '@nestjs/common';
import { Paralelo } from '../dominio/paralelo';
import { MAX_CREDITOS } from '../dominio/reglas';
import { CATALOGO, CatalogoOferta } from './puertos/catalogo-oferta';
import { REPO_INSCRIPCIONES, RepoInscripciones } from './puertos/repo-inscripciones';

// La oferta de la gestión CON los cupos disponibles. Los cupos son de Inscripción,
// por eso este servicio vive aquí y le pide el catálogo a Oferta académica a través de un puerto.
@Injectable()
export class OfertaService {
  constructor(
    @Inject(CATALOGO) private readonly ofertaRepo: CatalogoOferta,
    @Inject(REPO_INSCRIPCIONES) private readonly inscripcionesRepo: RepoInscripciones,
  ) {}

  ofertaDeLaGestion() {
    const oferta = this.ofertaRepo.leer();
    const inscritos = this.inscripcionesRepo.inscritosPorParalelo(oferta.gestion);

    const materias = oferta.materias.map((materia: any) => {
      const paralelos = oferta.paralelos
        .filter((datos: any) => datos.sigla === materia.sigla)
        .map((datos: any) => {
          const ocupados = inscritos.get(datos.id) ?? 0;
          return { ...datos, inscritos: ocupados, disponibles: Paralelo.desde(datos).disponibles(ocupados) };
        });
      return { ...materia, paralelos };
    });

    return {
      gestion: oferta.gestion,
      carrera: oferta.carrera,
      periodoInscripcion: oferta.periodoInscripcion,
      maxCreditos: MAX_CREDITOS,
      materias,
    };
  }

  // Versión 2 (app móvil): una lista plana de paralelos, paginada.
  paralelosPaginados(pagina: number, tamano: number) {
    const oferta = this.ofertaDeLaGestion();
    const todos = oferta.materias.flatMap((m: any) =>
      m.paralelos.map((p: any) => ({
        id: p.id,
        sigla: m.sigla,
        materia: m.nombre,
        creditos: m.creditos,
        docente: p.docente,
        horarios: p.horarios,
        disponibles: p.disponibles,
      })),
    );
    const desde = (pagina - 1) * tamano;
    return { gestion: oferta.gestion, maxCreditos: oferta.maxCreditos, total: todos.length, pagina, tamano, paralelos: todos.slice(desde, desde + tamano) };
  }
}
