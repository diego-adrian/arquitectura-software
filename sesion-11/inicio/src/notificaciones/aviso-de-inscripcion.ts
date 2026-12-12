import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { BusDeEventos, EVENTOS } from '../eventos/eventos';
import { InscripcionConfirmada } from '../inscripciones/dominio/inscripcion-confirmada';
import { correoDeConfirmacion } from './correo-de-confirmacion';
import { NOTIFICADOR, Notificador } from './notificador';

// Suscriptor: cuando se confirma una inscripción, avisa al estudiante por correo.
@Injectable()
export class AvisoDeInscripcion implements OnModuleInit {
  constructor(
    @Inject(EVENTOS) private readonly eventos: BusDeEventos,
    @Inject(NOTIFICADOR) private readonly notificador: Notificador,
  ) {}

  // Nest llama a onModuleInit al arrancar la app: ahí se registra el suscriptor.
  onModuleInit(): void {
    this.eventos.suscribir<InscripcionConfirmada>('InscripcionConfirmada', (evento) => this.avisar(evento));
  }

  async avisar(evento: InscripcionConfirmada): Promise<void> {
    const correo = correoDeConfirmacion(evento);
    await this.notificador.enviar(evento.estudiante.correo, correo.asunto, correo.cuerpo);
  }
}
