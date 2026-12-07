import { Module } from '@nestjs/common';
import { OfertaRepositorio } from './oferta.repositorio';

// Contexto Oferta académica: el catálogo de materias y paralelos de la gestión.
@Module({
  providers: [OfertaRepositorio],
  exports: [OfertaRepositorio], // API pública: leer el catálogo y la gestión
})
export class OfertaModule {}
