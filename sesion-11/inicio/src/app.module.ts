import { Module } from '@nestjs/common';
import { IdentidadModule } from './auth/identidad.module';
import { ConfiguracionModule } from './config/configuracion.module';
import { EventosModule } from './eventos/eventos.module';
import { HistorialModule } from './historial/historial.module';
import { InscripcionesModule } from './inscripciones/inscripciones.module';
import { NotificacionesModule } from './notificaciones/notificaciones.module';
import { OfertaModule } from './oferta/oferta.module';
import { PagosModule } from './pagos/pagos.module';
import { ReportesModule } from './reportes/reportes.module';

// Monolito modular: un módulo de Nest por contexto delimitado (ver docs/dominio/mapa-de-contextos.md).
// Cada módulo decide qué exporta; lo que no exporta, nadie más lo puede inyectar.
@Module({
  imports: [
    ConfiguracionModule,
    EventosModule,
    IdentidadModule,
    OfertaModule,
    PagosModule,
    NotificacionesModule,
    HistorialModule,
    InscripcionesModule,
    ReportesModule,
  ],
})
export class AppModule {}
