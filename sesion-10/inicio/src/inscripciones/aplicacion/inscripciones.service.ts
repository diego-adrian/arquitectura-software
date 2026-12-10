import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Arancel, ARANCELES } from '../dominio/aranceles';
import { Eleccion, InscripcionDeGestion } from '../dominio/inscripcion-de-gestion';
import { Paralelo } from '../dominio/paralelo';
import { validarSolicitud } from '../dominio/reglas';
import { CATALOGO, CatalogoOferta } from './puertos/catalogo-oferta';
import { COBROS, Cobros } from './puertos/cobros';
import { DIRECTORIO, DirectorioEstudiantes } from './puertos/directorio-estudiantes';
import { LECTOR_KARDEX, LectorKardex } from './puertos/lector-kardex';
import { RELOJ, Reloj } from './puertos/reloj';
import { REPO_INSCRIPCIONES, RepoInscripciones } from './puertos/repo-inscripciones';
import { BusDeEventos, EVENTOS } from '../../eventos/eventos';
import { InscripcionConfirmada } from '../dominio/inscripcion-confirmada';

@Injectable()
export class InscripcionesService {
  // Caso de uso: solo conoce puertos. Qué adaptador hay detrás lo decide app.module.ts.
  constructor(
    @Inject(REPO_INSCRIPCIONES) private readonly inscripciones: RepoInscripciones,
    @Inject(DIRECTORIO) private readonly usuarios: DirectorioEstudiantes,
    @Inject(CATALOGO) private readonly ofertaRepo: CatalogoOferta,
    @Inject(COBROS) private readonly pagos: Cobros,
    @Inject(LECTOR_KARDEX) private readonly kardex: LectorKardex,
    @Inject(ARANCELES) private readonly aranceles: Arancel[],
    @Inject(RELOJ) private readonly reloj: Reloj,
    @Inject(EVENTOS) private readonly eventos: BusDeEventos,
  ) {}

  // Orquesta la inscripción. Las reglas del reglamento las aplica el agregado InscripcionDeGestion.
  async inscribir(estudianteId: string, body: any) {
    this.rechazarSi(validarSolicitud(body));
    const estudiante = this.buscarEstudiante(estudianteId);
    const oferta = this.ofertaRepo.leer();
    const gestion = oferta.gestion;
    this.verificarPeriodo(oferta);
    this.verificarQueNoEsteInscrito(estudianteId, gestion);

    const elecciones = this.elecciones(oferta, body.paralelos);
    const inscritosPorParalelo = this.inscripciones.inscritosPorParalelo(gestion);
    const siglasAprobadas = await this.kardex.siglasAprobadas(estudiante.codigo);
    const inscripcion = InscripcionDeGestion.crear({
      id: `INS-${randomUUID().slice(0, 8)}`,
      estudianteId,
      codigo: estudiante.codigo,
      gestion,
      elecciones,
      inscritosPorParalelo,
      siglasAprobadas,
      fecha: this.reloj.ahora().toISOString(),
    });

    // La app móvil antigua ya manda el monto calculado
    const monto = body.monto ?? this.montoPara(estudiante.tipo, inscripcion.creditos);

    // ADR-0003: reservar el cupo de forma atómica ANTES de cobrar. Nace PENDIENTE_PAGO y ya ocupa su lugar.
    this.inscripciones.reservar(inscripcion.aDatos(), (inscritos) =>
      elecciones.forEach((e) => e.paralelo.verificarQueHayCupo(inscritos.get(e.paralelo.id) ?? 0)),
    );
    const cobro = await this.cobrarOLiberar(inscripcion, estudiante, monto);
    inscripcion.registrarPago(cobro.id, monto);
    this.inscripciones.actualizar(inscripcion.aDatos());

    await this.eventos.publicar(this.inscripcionConfirmada(inscripcion, estudiante, elecciones, monto)); // quien quiera, reacciona
    return inscripcion.aDatos();
  }

  buscar(id: string) {
    const inscripcion = this.inscripciones.buscar(id);
    if (!inscripcion) {
      throw new NotFoundException('Inscripción no encontrada');
    }
    return inscripcion;
  }

  deLaGestion(estudianteId: string) {
    const inscripcion = this.inscripciones.deEstudiante(estudianteId, this.ofertaRepo.gestionActual());
    if (!inscripcion) {
      throw new NotFoundException('Todavía no te inscribiste en esta gestión');
    }
    return inscripcion;
  }

  retirar(estudianteId: string, id: string, paraleloId: string) {
    const datos = this.inscripciones.buscar(id);
    if (!datos) {
      throw new NotFoundException('Inscripción no encontrada');
    }
    const inscripcion = InscripcionDeGestion.desde(datos);
    if (!inscripcion.esDe(estudianteId)) {
      throw new ForbiddenException('Esta inscripción no es tuya');
    }

    const oferta = this.ofertaRepo.leer();
    const sigla = oferta.paralelos.find((p: any) => p.id === paraleloId)?.sigla;
    const creditos = oferta.materias.find((m: any) => m.sigla === sigla)?.creditos ?? 0;
    inscripcion.retirar(paraleloId, creditos);
    this.inscripciones.actualizar(inscripcion.aDatos());
    return inscripcion.aDatos();
  }

  // --- Pasos de la inscripción ---

  private rechazarSi(error: string | null): void {
    if (error) {
      throw new BadRequestException(error);
    }
  }

  private buscarEstudiante(estudianteId: string) {
    const estudiante = this.usuarios.buscarPorId(estudianteId);
    if (!estudiante || estudiante.rol !== 'estudiante') {
      throw new ForbiddenException('Solo los estudiantes pueden inscribirse');
    }
    return estudiante;
  }

  private verificarPeriodo(oferta: any): void {
    const hoy = this.reloj.ahora();
    if (hoy < new Date(oferta.periodoInscripcion.inicio) || hoy > new Date(oferta.periodoInscripcion.fin)) {
      throw new BadRequestException('Fuera del periodo de inscripción');
    }
  }

  private verificarQueNoEsteInscrito(estudianteId: string, gestion: string): void {
    if (this.inscripciones.deEstudiante(estudianteId, gestion)) {
      throw new ConflictException('Ya tienes una inscripción en esta gestión');
    }
  }

  private elecciones(oferta: any, ids: string[]): Eleccion[] {
    return ids.map((id) => {
      const datos = oferta.paralelos.find((p: any) => p.id === id);
      if (!datos) {
        throw new BadRequestException(`El paralelo ${id} no existe`);
      }
      return { paralelo: Paralelo.desde(datos), materia: oferta.materias.find((m: any) => m.sigla === datos.sigla) };
    });
  }

  private inscripcionConfirmada(inscripcion: InscripcionDeGestion, estudiante: any, elecciones: Eleccion[], monto: number): InscripcionConfirmada {
    const datos = inscripcion.aDatos();
    return {
      tipo: 'InscripcionConfirmada',
      inscripcionId: datos.id,
      estudianteId: datos.estudianteId,
      gestion: datos.gestion,
      estudiante: { nombre: estudiante.nombre, correo: estudiante.correo },
      materias: elecciones.map((e) => ({ sigla: e.materia.sigla, nombre: e.materia.nombre, grupo: e.paralelo.grupo })),
      creditos: datos.creditos,
      monto,
      fecha: datos.fecha,
    };
  }

  // Si el cobro falla, la reserva se libera: el cupo vuelve a estar disponible.
  private async cobrarOLiberar(inscripcion: InscripcionDeGestion, estudiante: any, monto: number) {
    const datos = inscripcion.aDatos();
    try {
      return await this.pagos.cobrar(datos.estudianteId, monto, `Matrícula ${datos.gestion} - ${estudiante.codigo}`, datos.gestion);
    } catch (error) {
      this.inscripciones.eliminar(datos.id);
      throw error;
    }
  }

  private montoPara(tipo: string, creditos: number): number {
    const arancel = this.aranceles.find((a) => a.tipo === tipo);
    if (!arancel) {
      throw new Error(`No hay arancel para el tipo de estudiante "${tipo}"`);
    }
    return Math.round(arancel.calcular(creditos) * 100) / 100;
  }
}
