import { Module } from '@nestjs/common';
import { AvisoDeInscripcion } from './aviso-de-inscripcion';
import { CorreoInstitucional } from './correo-institucional';
import { NOTIFICADOR } from './notificador';

// Contexto Notificaciones: reacciona a los eventos y avisa al estudiante.
@Module({
  providers: [{ provide: NOTIFICADOR, useClass: CorreoInstitucional }, AvisoDeInscripcion],
  exports: [NOTIFICADOR],
})
export class NotificacionesModule {}
