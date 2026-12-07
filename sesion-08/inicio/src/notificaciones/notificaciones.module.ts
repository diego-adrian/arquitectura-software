import { Module } from '@nestjs/common';
import { CorreoInstitucional } from './correo-institucional';
import { NOTIFICADOR } from './notificador';

// Contexto Notificaciones: avisar al estudiante.
@Module({
  providers: [{ provide: NOTIFICADOR, useClass: CorreoInstitucional }],
  exports: [NOTIFICADOR],
})
export class NotificacionesModule {}
