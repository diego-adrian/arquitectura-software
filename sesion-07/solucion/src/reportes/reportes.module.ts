import { Module } from '@nestjs/common';
import { InscripcionesModule } from '../inscripciones/inscripciones.module';
import { OfertaModule } from '../oferta/oferta.module';
import { PagosModule } from '../pagos/pagos.module';
import { ReportesController } from './reportes.controller';
import { ReportesService } from './reportes.service';

// Contexto Reportes: ocupación y recaudación para la Dirección de Carrera.
@Module({
  imports: [InscripcionesModule, OfertaModule, PagosModule],
  controllers: [ReportesController],
  providers: [ReportesService],
})
export class ReportesModule {}
