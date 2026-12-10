import { Module } from '@nestjs/common';
import { PagosRepositorio } from './pagos.repositorio';
import { PagosService } from './pagos.service';
import { PASARELA } from './pasarela';
import { PasarelaProtegida } from './pasarela-protegida';
import { PasarelaQrClient } from './pasarela-qr.client';

// Contexto Pagos: cobrar y registrar los pagos. La pasarela es un detalle interno: no se exporta.
@Module({
  providers: [
    PagosService,
    PagosRepositorio,
    {
      provide: PASARELA,
      // La pasarela real (con timeout) envuelta en la protección: compartimento, reintento y disyuntor
      useFactory: () =>
        new PasarelaProtegida(new PasarelaQrClient(), {
          maxSimultaneos: 20,
          reintentos: 1,
          esperaBaseMs: 100,
          umbralDeFallas: 5,
          enfriamientoMs: 30_000,
        }),
    },
  ],
  exports: [PagosService, PagosRepositorio],
})
export class PagosModule {}
