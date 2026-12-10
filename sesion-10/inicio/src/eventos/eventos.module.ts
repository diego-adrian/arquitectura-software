import { Global, Module } from '@nestjs/common';
import { BusEnMemoria } from './bus-en-memoria';
import { EVENTOS } from './eventos';

// Global: cualquier contexto puede publicar o suscribirse sin importar este módulo.
@Global()
@Module({
  providers: [{ provide: EVENTOS, useClass: BusEnMemoria }],
  exports: [EVENTOS],
})
export class EventosModule {}
