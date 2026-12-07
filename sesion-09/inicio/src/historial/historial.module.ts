import { Module } from '@nestjs/common';
import { IdentidadModule } from '../auth/identidad.module';
import { HISTORIAL } from './aplicacion/historial-academico';
import { KardexService } from './aplicacion/kardex.service';
import { KardexController } from './http/kardex.controller';
import { SistemaAcademicoAcl } from './infraestructura/sistema-academico.acl';
import { SistemaAcademicoClient } from './infraestructura/sistema-academico.client';

// Contexto Historial académico: el kardex, siempre a través de la capa anticorrupción.
// El cliente del legado NO se exporta: nadie fuera de este módulo puede hablar con el legado directamente.
@Module({
  imports: [IdentidadModule],
  controllers: [KardexController],
  providers: [KardexService, SistemaAcademicoClient, { provide: HISTORIAL, useClass: SistemaAcademicoAcl }],
  exports: [HISTORIAL],
})
export class HistorialModule {}
