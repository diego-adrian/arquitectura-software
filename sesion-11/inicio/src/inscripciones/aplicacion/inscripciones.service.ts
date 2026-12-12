import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Arancel, ARANCELES } from '../dominio/aranceles';
import { Eleccion, InscripcionDeGestion } from '../dominio/inscripcion-de-gestion';
import { Paralelo } from '../dominio/paralelo';
import { validarSolicitud } from '../dominio/reglas';
import { CATALOGO, CatalogoOferta } from './puertos/catalogo-oferta';
import { COBROS, CobroNoDisponible, Cobros } from './puertos/cobros';
import { DIRECTORIO, DirectorioEstudiantes } from './puertos/directorio-estudiantes';
import { LECTOR_KARDEX, LectorKardex } from './puertos/lector-kardex';
import { RELOJ, Reloj } from './puertos/reloj';
import { REPO_INSCRIPCIONES, RepoInscripciones } from './puertos/repo-inscripciones';
import { BusDeEventos, EVENTOS } from '../../eventos/eventos';
import { InscripcionConfirmada } from '../dominio/inscripcion-confirmada';

// Lo que ve el estudiante si la pasarela no responde: su cupo NO se pierde.
const PAGO_PENDIENTE = 'La pasarela de pago no respondió. Tu cupo quedó reservado: completa el pago desde "Mi inscripción".';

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

    // El monto lo calcula SIEMPRE el servidor: si el cliente manda uno, se ignora (frontera de confianza)
    const monto = this.montoPara(estudiante.tipo, inscripcion.creditos);

    // ADR-0003: reservar el cupo de forma atómica ANTES de cobrar. Nace PENDIENTE_PAGO y ya ocupa su lugar.
    this.inscripciones.reservar(inscripcion.aDatos(), (inscritos) =>
      elecciones.forEach((e) => e.paralelo.verificarQueHayCupo(inscritos.get(e.paralelo.id) ?? 0)),
    );
    const cobro = await this.cobrarOLiberar(inscripcion, estudiante, monto);
    if (!cobro) {
      // La pasarela no está disponible: el cupo queda reservado y el estudiante paga después (POST /:id/pago)
      return { ...inscripcion.aDatos(), mensaje: PAGO_PENDIENTE };
    }
    return this.confirmar(inscripcion, estudiante, elecciones, cobro.id, monto);
  }

  // Completar el pago de una inscripción PENDIENTE_PAGO. Usa la misma clave de idempotencia (el id):
  // si el primer intento sí llegó al banco, la pasarela devuelve ese mismo cobro y no se cobra dos veces.
  async pagar(estudianteId: string, id: string) {
    const datos = this.inscripciones.buscar(id);
    if (!datos || datos.estudianteId !== estudianteId) {
      throw new NotFoundException('Inscripción no encontrada');
    }
    if (datos.estado === 'PAGADA') {
      throw new ConflictException('Esta inscripción ya está pagada');
    }
    const inscripcion = InscripcionDeGestion.desde(datos);
    const estudiante = this.buscarEstudiante(estudianteId);
    const elecciones = this.elecciones(this.ofertaRepo.leer(), datos.paralelos);
    const monto = this.montoPara(estudiante.tipo, inscripcion.creditos);
    try {
      const cobro = await this.pagos.cobrar(estudianteId, monto, `Matrícula ${datos.gestion} - ${estudiante.codigo}`, datos.gestion, id);
      return this.confirmar(inscripcion, estudiante, elecciones, cobro.id, monto);
    } catch (error) {
      if (error instanceof CobroNoDisponible) {
        throw new ServiceUnavailableException(PAGO_PENDIENTE);
      }
      throw error;
    }
  }

  // Lo que pagaría el estudiante por esos paralelos. El frontend lo muestra; ya no lo calcula él.
  cotizar(estudianteId: string, ids: string[]) {
    this.rechazarSi(validarSolicitud({ paralelos: ids }));
    const estudiante = this.buscarEstudiante(estudianteId);
    const creditos = this.elecciones(this.ofertaRepo.leer(), ids).reduce((total, e) => total + e.materia.creditos, 0);
    return { creditos, monto: this.montoPara(estudiante.tipo, creditos) };
  }

  // Un estudiante solo ve SU inscripción; la Dirección ve todas. A los demás, 404: ni se confirma que existe.
  buscar(id: string, sesion: { id: string; rol: string }) {
    const inscripcion = this.inscripciones.buscar(id);
    if (!inscripcion || (inscripcion.estudianteId !== sesion.id && sesion.rol !== 'director')) {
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

  // Si la pasarela no está disponible, la reserva queda PENDIENTE_PAGO: el cupo no se pierde (ADR-0007).
  // Si el cobro se rechaza por otra razón, la reserva se libera.
  private async cobrarOLiberar(inscripcion: InscripcionDeGestion, estudiante: any, monto: number): Promise<{ id: string } | null> {
    const datos = inscripcion.aDatos();
    try {
      return await this.pagos.cobrar(datos.estudianteId, monto, `Matrícula ${datos.gestion} - ${estudiante.codigo}`, datos.gestion, datos.id);
    } catch (error) {
      if (error instanceof CobroNoDisponible) {
        return null;
      }
      this.inscripciones.eliminar(datos.id);
      throw error;
    }
  }

  private async confirmar(inscripcion: InscripcionDeGestion, estudiante: any, elecciones: Eleccion[], pagoId: string, monto: number) {
    inscripcion.registrarPago(pagoId, monto);
    this.inscripciones.actualizar(inscripcion.aDatos());
    await this.eventos.publicar(this.inscripcionConfirmada(inscripcion, estudiante, elecciones, monto)); // quien quiera, reacciona
    return inscripcion.aDatos();
  }

  private montoPara(tipo: string, creditos: number): number {
    const arancel = this.aranceles.find((a) => a.tipo === tipo);
    if (!arancel) {
      throw new Error(`No hay arancel para el tipo de estudiante "${tipo}"`);
    }
    return Math.round(arancel.calcular(creditos) * 100) / 100;
  }
}
