import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import * as path from 'node:path';
import { IdentidadModule } from '../auth/identidad.module';
import { CONFIGURACION, Configuracion } from '../config/configuracion';
import { HistorialModule } from '../historial/historial.module';
import { OfertaModule } from '../oferta/oferta.module';
import { OfertaRepositorio } from '../oferta/oferta.repositorio';
import { PagosModule } from '../pagos/pagos.module';
import { UsuariosRepositorio } from '../usuarios/usuarios.repositorio';
import { InscripcionesService } from './aplicacion/inscripciones.service';
import { OfertaService } from './aplicacion/oferta.service';
import { CATALOGO } from './aplicacion/puertos/catalogo-oferta';
import { COBROS } from './aplicacion/puertos/cobros';
import { DIRECTORIO } from './aplicacion/puertos/directorio-estudiantes';
import { LECTOR_KARDEX } from './aplicacion/puertos/lector-kardex';
import { RELOJ } from './aplicacion/puertos/reloj';
import { REPO_INSCRIPCIONES } from './aplicacion/puertos/repo-inscripciones';
import { CONSULTA_INSCRIPCIONES } from './aplicacion/puertos/consulta-inscripciones';
import { ARANCELES, ARANCELES_VIGENTES } from './dominio/aranceles';
import { InscripcionesController } from './http/inscripciones.controller';
import { OfertaController } from './http/oferta.controller';
import { OfertaV2Controller } from './http/oferta-v2.controller';
import { ReglaIncumplidaFilter } from './http/regla-incumplida.filter';
import { InscripcionesJsonRepositorio } from './infraestructura/inscripciones-json.repositorio';
import { InscripcionesSqliteRepositorio } from './infraestructura/inscripciones-sqlite.repositorio';
import { KardexDesdeHistorial } from './infraestructura/kardex-desde-historial';
import { CobrosConPagos } from './infraestructura/cobros-con-pagos';
import { RelojDelSistema } from './infraestructura/reloj-del-sistema';
import { CatalogoEnCache } from './infraestructura/catalogo-en-cache';
import { Reloj } from './aplicacion/puertos/reloj';

// Contexto Inscripción (núcleo, hexagonal). Usa la API pública de otros contextos a través de sus puertos.
@Module({
  imports: [IdentidadModule, OfertaModule, PagosModule, HistorialModule],
  controllers: [InscripcionesController, OfertaController, OfertaV2Controller],
  providers: [
    InscripcionesService,
    OfertaService,
    {
      provide: REPO_INSCRIPCIONES,
      inject: [CONFIGURACION],
      useFactory: (config: Configuracion) =>
        config.almacen === 'sqlite'
          ? new InscripcionesSqliteRepositorio(path.join(config.carpetaDatos, 'cupo.db'))
          : new InscripcionesJsonRepositorio(),
    },
    { provide: CONSULTA_INSCRIPCIONES, useExisting: REPO_INSCRIPCIONES },
    { provide: RELOJ, useClass: RelojDelSistema },
    { provide: LECTOR_KARDEX, useClass: KardexDesdeHistorial },
    {
      provide: CATALOGO,
      inject: [OfertaRepositorio, RELOJ],
      useFactory: (catalogo: OfertaRepositorio, reloj: Reloj) => new CatalogoEnCache(catalogo, reloj),
    },
    { provide: DIRECTORIO, useExisting: UsuariosRepositorio },
    { provide: COBROS, useClass: CobrosConPagos },
    { provide: ARANCELES, useValue: ARANCELES_VIGENTES },
    { provide: APP_FILTER, useClass: ReglaIncumplidaFilter },
  ],
  exports: [CONSULTA_INSCRIPCIONES], // API pública: solo lectura (la usan los reportes)
})
export class InscripcionesModule {}
