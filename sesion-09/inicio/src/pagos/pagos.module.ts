import { Module } from '@nestjs/common';
import { PagosRepositorio } from './pagos.repositorio';
import { PagosService } from './pagos.service';
import { PASARELA } from './pasarela';
import { PasarelaQrClient } from './pasarela-qr.client';

// Contexto Pagos: cobrar y registrar los pagos. La pasarela es un detalle interno: no se exporta.
@Module({
  providers: [PagosService, PagosRepositorio, { provide: PASARELA, useClass: PasarelaQrClient }],
  exports: [PagosService, PagosRepositorio],
})
export class PagosModule {}
