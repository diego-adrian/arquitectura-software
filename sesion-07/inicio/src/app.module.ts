import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import * as path from 'node:path';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { CONFIGURACION, Configuracion, leerConfiguracion } from './config/configuracion';
import { InscripcionesService } from './inscripciones/aplicacion/inscripciones.service';
import { CATALOGO } from './inscripciones/aplicacion/puertos/catalogo-oferta';
import { COBROS } from './inscripciones/aplicacion/puertos/cobros';
import { DIRECTORIO } from './inscripciones/aplicacion/puertos/directorio-estudiantes';
import { LECTOR_KARDEX } from './inscripciones/aplicacion/puertos/lector-kardex';
import { RELOJ } from './inscripciones/aplicacion/puertos/reloj';
import { REPO_INSCRIPCIONES } from './inscripciones/aplicacion/puertos/repo-inscripciones';
import { ARANCELES, ARANCELES_VIGENTES } from './inscripciones/dominio/aranceles';
import { InscripcionesController } from './inscripciones/http/inscripciones.controller';
import { ReglaIncumplidaFilter } from './inscripciones/http/regla-incumplida.filter';
import { InscripcionesJsonRepositorio } from './inscripciones/infraestructura/inscripciones-json.repositorio';
import { InscripcionesSqliteRepositorio } from './inscripciones/infraestructura/inscripciones-sqlite.repositorio';
import { KardexLegadoClient } from './inscripciones/infraestructura/kardex-legado.client';
import { RelojDelSistema } from './inscripciones/infraestructura/reloj-del-sistema';
import { KardexController } from './kardex/kardex.controller';
import { KardexService } from './kardex/kardex.service';
import { SistemaAcademicoClient } from './kardex/sistema-academico.client';
import { CorreoInstitucional } from './notificaciones/correo-institucional';
import { NOTIFICADOR } from './notificaciones/notificador';
import { OfertaController } from './oferta/oferta.controller';
import { OfertaRepositorio } from './oferta/oferta.repositorio';
import { OfertaService } from './oferta/oferta.service';
import { PagosRepositorio } from './pagos/pagos.repositorio';
import { PagosService } from './pagos/pagos.service';
import { PASARELA } from './pagos/pasarela';
import { PasarelaQrClient } from './pagos/pasarela-qr.client';
import { ReportesController } from './reportes/reportes.controller';
import { ReportesService } from './reportes/reportes.service';
import { UsuariosRepositorio } from './usuarios/usuarios.repositorio';

@Module({
  controllers: [AuthController, OfertaController, InscripcionesController, KardexController, ReportesController],
  providers: [
    { provide: CONFIGURACION, useFactory: () => leerConfiguracion() },

    // Inscripción (núcleo, hexagonal): el caso de uso y los adaptadores de cada puerto
    InscripcionesService,
    {
      provide: REPO_INSCRIPCIONES,
      inject: [CONFIGURACION],
      useFactory: (config: Configuracion) =>
        config.almacen === 'sqlite'
          ? new InscripcionesSqliteRepositorio(path.join(config.carpetaDatos, 'cupo.db'))
          : new InscripcionesJsonRepositorio(),
    },
    { provide: RELOJ, useClass: RelojDelSistema },
    { provide: LECTOR_KARDEX, useClass: KardexLegadoClient },
    { provide: CATALOGO, useExisting: OfertaRepositorio },
    { provide: DIRECTORIO, useExisting: UsuariosRepositorio },
    { provide: COBROS, useExisting: PagosService },
    { provide: ARANCELES, useValue: ARANCELES_VIGENTES },
    { provide: APP_FILTER, useClass: ReglaIncumplidaFilter },

    // Los demás contextos siguen por capas (servicio → repositorio)
    AuthService,
    OfertaService,
    PagosService,
    KardexService,
    ReportesService,
    UsuariosRepositorio,
    OfertaRepositorio,
    PagosRepositorio,
    SistemaAcademicoClient,
    { provide: PASARELA, useClass: PasarelaQrClient },
    { provide: NOTIFICADOR, useClass: CorreoInstitucional },
  ],
})
export class AppModule {}
