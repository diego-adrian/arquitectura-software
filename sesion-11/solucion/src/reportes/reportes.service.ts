import { Inject, Injectable } from '@nestjs/common';
import { Paralelo } from '../inscripciones/dominio/paralelo';
import { CONSULTA_INSCRIPCIONES, ConsultaDeInscripciones } from '../inscripciones/aplicacion/puertos/consulta-inscripciones';
import { OfertaRepositorio } from '../oferta/oferta.repositorio';
import { PagosRepositorio } from '../pagos/pagos.repositorio';

// Capa de negocio: el reporte de ocupación para la Dirección de Carrera.
@Injectable()
export class ReportesService {
  constructor(
    private readonly ofertaRepo: OfertaRepositorio,
    @Inject(CONSULTA_INSCRIPCIONES) private readonly inscripcionesRepo: ConsultaDeInscripciones,
    private readonly pagosRepo: PagosRepositorio,
  ) {}

  ocupacion(pagina = 1, tamano = 50) {
    const oferta = this.ofertaRepo.leer();
    const inscritos = this.inscripcionesRepo.inscritosPorParalelo(oferta.gestion);
    const pagos = this.pagosRepo.deLaGestion(oferta.gestion);

    const paralelos = oferta.paralelos.map((datos: any) => {
      const { cupo, porcentaje } = Paralelo.desde(datos).ocupacion(inscritos.get(datos.id) ?? 0);
      return {
        id: datos.id,
        sigla: datos.sigla,
        docente: datos.docente,
        cupo,
        inscritos: inscritos.get(datos.id) ?? 0,
        ocupacion: porcentaje,
      };
    });

    return {
      gestion: oferta.gestion,
      totalInscritos: this.inscripcionesRepo.deLaGestion(oferta.gestion).length,
      recaudado: pagos.reduce((total: number, p: any) => total + p.monto, 0),
      totalParalelos: paralelos.length,
      pagina,
      tamano,
      paralelos: paralelos.slice((pagina - 1) * tamano, pagina * tamano),
    };
  }
}
