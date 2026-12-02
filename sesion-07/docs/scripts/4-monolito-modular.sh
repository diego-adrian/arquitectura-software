#!/usr/bin/env bash
# 4 · Monolito modular · Sesión 7 · Mejorar sin reescribir desde cero
# Un módulo de Nest por contexto, cada uno con su API pública. AppModule solo los reúne. Al final se
# retiran las pruebas del problema del legado y se registra la decisión en el ADR-0005.
# Uso, desde la carpeta de Cupo (inicio/):  bash ../docs/scripts/4-monolito-modular.sh
# Si algo sale mal a mitad de camino, vuelve al estado anterior con git (git checkout . && git clean -fd).
set -euo pipefail

falla() { echo "✗ $1" >&2; exit 1; }

# Reemplaza un fragmento exacto de un archivo. El fragmento tiene que aparecer una sola vez.
editar() {
  ARCHIVO="$1" node -e '
    const fs = require("fs");
    const archivo = process.env.ARCHIVO;
    let buscar, poner;
    eval(fs.readFileSync(0, "utf8"));
    const texto = fs.readFileSync(archivo, "utf8");
    const veces = texto.split(buscar).length - 1;
    if (veces !== 1) { console.error("✗ " + archivo + ": el fragmento a buscar aparece " + veces + " veces"); process.exit(1); }
    fs.writeFileSync(archivo, texto.replace(buscar, () => poner));
  '
}

# Comprobar que estamos en Cupo, que lo anterior está aplicado y que este script no se aplicó antes
[ -f package.json ] && grep -q '"name": "cupo"' package.json || falla "Ejecuta el script desde la carpeta de Cupo, donde está package.json."
[ ! -e src/inscripciones/infraestructura/kardex-legado.client.ts ] || falla "Primero aplica 3-strangler-fig.sh."
[ ! -e src/inscripciones/inscripciones.module.ts ] || falla "El monolito modular ya está aplicado: no hay nada que hacer."


# ==================================================================================================
# Paso 6 de la guía · Un módulo de Nest por contexto, con su API pública
# ==================================================================================================

# La configuración se vuelve un módulo global: cualquier contexto la puede pedir.
[ ! -e "src/config/configuracion.module.ts" ] || falla "src/config/configuracion.module.ts ya existe"
mkdir -p "$(dirname "src/config/configuracion.module.ts")"
cat > "src/config/configuracion.module.ts" <<'CUPO_FIN'
import { Global, Module } from '@nestjs/common';
import { CONFIGURACION, leerConfiguracion } from './configuracion';

// Global: cualquier módulo puede pedir CONFIGURACION sin importarlo.
@Global()
@Module({
  providers: [{ provide: CONFIGURACION, useFactory: () => leerConfiguracion() }],
  exports: [CONFIGURACION],
})
export class ConfiguracionModule {}
CUPO_FIN
echo "✓ creado      src/config/configuracion.module.ts"

# El contexto Identidad, con su API pública: solo exporta lo que otros pueden usar (buscar un
# usuario).
[ ! -e "src/auth/identidad.module.ts" ] || falla "src/auth/identidad.module.ts ya existe"
mkdir -p "$(dirname "src/auth/identidad.module.ts")"
cat > "src/auth/identidad.module.ts" <<'CUPO_FIN'
import { Module } from '@nestjs/common';
import { UsuariosRepositorio } from '../usuarios/usuarios.repositorio';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

// Contexto Identidad: quién es el usuario y qué rol tiene.
@Module({
  controllers: [AuthController],
  providers: [AuthService, UsuariosRepositorio],
  exports: [UsuariosRepositorio], // API pública: buscar un usuario
})
export class IdentidadModule {}
CUPO_FIN
echo "✓ creado      src/auth/identidad.module.ts"

# El contexto Oferta académica: exporta el catálogo, nada más.
[ ! -e "src/oferta/oferta.module.ts" ] || falla "src/oferta/oferta.module.ts ya existe"
mkdir -p "$(dirname "src/oferta/oferta.module.ts")"
cat > "src/oferta/oferta.module.ts" <<'CUPO_FIN'
import { Module } from '@nestjs/common';
import { OfertaRepositorio } from './oferta.repositorio';

// Contexto Oferta académica: el catálogo de materias y paralelos de la gestión.
@Module({
  providers: [OfertaRepositorio],
  exports: [OfertaRepositorio], // API pública: leer el catálogo y la gestión
})
export class OfertaModule {}
CUPO_FIN
echo "✓ creado      src/oferta/oferta.module.ts"

# El contexto Pagos: la pasarela queda privada y nadie de afuera la puede inyectar.
[ ! -e "src/pagos/pagos.module.ts" ] || falla "src/pagos/pagos.module.ts ya existe"
mkdir -p "$(dirname "src/pagos/pagos.module.ts")"
cat > "src/pagos/pagos.module.ts" <<'CUPO_FIN'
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
CUPO_FIN
echo "✓ creado      src/pagos/pagos.module.ts"

# El contexto Notificaciones: exporta el notificador.
[ ! -e "src/notificaciones/notificaciones.module.ts" ] || falla "src/notificaciones/notificaciones.module.ts ya existe"
mkdir -p "$(dirname "src/notificaciones/notificaciones.module.ts")"
cat > "src/notificaciones/notificaciones.module.ts" <<'CUPO_FIN'
import { Module } from '@nestjs/common';
import { CorreoInstitucional } from './correo-institucional';
import { NOTIFICADOR } from './notificador';

// Contexto Notificaciones: avisar al estudiante.
@Module({
  providers: [{ provide: NOTIFICADOR, useClass: CorreoInstitucional }],
  exports: [NOTIFICADOR],
})
export class NotificacionesModule {}
CUPO_FIN
echo "✓ creado      src/notificaciones/notificaciones.module.ts"

# El contexto Historial: exporta solo el puerto. El cliente del legado no se exporta, así nadie
# habla con el legado por fuera de la ACL.
[ ! -e "src/historial/historial.module.ts" ] || falla "src/historial/historial.module.ts ya existe"
mkdir -p "$(dirname "src/historial/historial.module.ts")"
cat > "src/historial/historial.module.ts" <<'CUPO_FIN'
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
CUPO_FIN
echo "✓ creado      src/historial/historial.module.ts"

# La oferta con cupos es de Inscripción (los cupos son suyos): el servicio se muda a ese contexto.
[ -f "src/oferta/oferta.service.ts" ] && [ ! -e "src/inscripciones/aplicacion/oferta.service.ts" ] || falla "no se puede mover src/oferta/oferta.service.ts a src/inscripciones/aplicacion/oferta.service.ts"
mkdir -p "$(dirname "src/inscripciones/aplicacion/oferta.service.ts")"
mv "src/oferta/oferta.service.ts" "src/inscripciones/aplicacion/oferta.service.ts"
rmdir -p "$(dirname "src/oferta/oferta.service.ts")" 2>/dev/null || true
echo "✓ movido      src/oferta/oferta.service.ts → src/inscripciones/aplicacion/oferta.service.ts"

# Le pide el catálogo a Oferta académica por un puerto, en vez de importar su repositorio.
[ -f "src/inscripciones/aplicacion/oferta.service.ts" ] || falla "src/inscripciones/aplicacion/oferta.service.ts no existe"
cat > "src/inscripciones/aplicacion/oferta.service.ts" <<'CUPO_FIN'
import { Inject, Injectable } from '@nestjs/common';
import { Paralelo } from '../dominio/paralelo';
import { MAX_CREDITOS } from '../dominio/reglas';
import { CATALOGO, CatalogoOferta } from './puertos/catalogo-oferta';
import { REPO_INSCRIPCIONES, RepoInscripciones } from './puertos/repo-inscripciones';

// La oferta de la gestión CON los cupos disponibles. Los cupos son de Inscripción,
// por eso este servicio vive aquí y le pide el catálogo a Oferta académica a través de un puerto.
@Injectable()
export class OfertaService {
  constructor(
    @Inject(CATALOGO) private readonly ofertaRepo: CatalogoOferta,
    @Inject(REPO_INSCRIPCIONES) private readonly inscripcionesRepo: RepoInscripciones,
  ) {}

  ofertaDeLaGestion() {
    const oferta = this.ofertaRepo.leer();
    const inscritos = this.inscripcionesRepo.inscritosPorParalelo(oferta.gestion);

    const materias = oferta.materias.map((materia: any) => {
      const paralelos = oferta.paralelos
        .filter((datos: any) => datos.sigla === materia.sigla)
        .map((datos: any) => {
          const ocupados = inscritos.get(datos.id) ?? 0;
          return { ...datos, inscritos: ocupados, disponibles: Paralelo.desde(datos).disponibles(ocupados) };
        });
      return { ...materia, paralelos };
    });

    return {
      gestion: oferta.gestion,
      carrera: oferta.carrera,
      periodoInscripcion: oferta.periodoInscripcion,
      maxCreditos: MAX_CREDITOS,
      materias,
    };
  }
}
CUPO_FIN
echo "✓ reemplazado src/inscripciones/aplicacion/oferta.service.ts"

# El controlador de la oferta va con su servicio.
[ -f "src/oferta/oferta.controller.ts" ] && [ ! -e "src/inscripciones/http/oferta.controller.ts" ] || falla "no se puede mover src/oferta/oferta.controller.ts a src/inscripciones/http/oferta.controller.ts"
mkdir -p "$(dirname "src/inscripciones/http/oferta.controller.ts")"
mv "src/oferta/oferta.controller.ts" "src/inscripciones/http/oferta.controller.ts"
rmdir -p "$(dirname "src/oferta/oferta.controller.ts")" 2>/dev/null || true
echo "✓ movido      src/oferta/oferta.controller.ts → src/inscripciones/http/oferta.controller.ts"

# Se actualizan sus imports.
[ -f "src/inscripciones/http/oferta.controller.ts" ] || falla "src/inscripciones/http/oferta.controller.ts no existe"
cat > "src/inscripciones/http/oferta.controller.ts" <<'CUPO_FIN'
import { Controller, Get, UseGuards } from '@nestjs/common';
import { SesionGuard } from '../../auth/sesion.guard';
import { OfertaService } from '../aplicacion/oferta.service';

// Capa de presentación: recibe la petición, delega y responde.
@Controller('api')
@UseGuards(SesionGuard)
export class OfertaController {
  constructor(private readonly servicio: OfertaService) {}

  @Get('oferta')
  oferta() {
    return this.servicio.ofertaDeLaGestion();
  }
}
CUPO_FIN
echo "✓ reemplazado src/inscripciones/http/oferta.controller.ts"

# El contexto Inscripción, el núcleo: conecta sus puertos con la API pública de los otros módulos.
[ ! -e "src/inscripciones/inscripciones.module.ts" ] || falla "src/inscripciones/inscripciones.module.ts ya existe"
mkdir -p "$(dirname "src/inscripciones/inscripciones.module.ts")"
cat > "src/inscripciones/inscripciones.module.ts" <<'CUPO_FIN'
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import * as path from 'node:path';
import { IdentidadModule } from '../auth/identidad.module';
import { CONFIGURACION, Configuracion } from '../config/configuracion';
import { HistorialModule } from '../historial/historial.module';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { OfertaModule } from '../oferta/oferta.module';
import { OfertaRepositorio } from '../oferta/oferta.repositorio';
import { PagosModule } from '../pagos/pagos.module';
import { PagosService } from '../pagos/pagos.service';
import { UsuariosRepositorio } from '../usuarios/usuarios.repositorio';
import { InscripcionesService } from './aplicacion/inscripciones.service';
import { OfertaService } from './aplicacion/oferta.service';
import { CATALOGO } from './aplicacion/puertos/catalogo-oferta';
import { COBROS } from './aplicacion/puertos/cobros';
import { DIRECTORIO } from './aplicacion/puertos/directorio-estudiantes';
import { LECTOR_KARDEX } from './aplicacion/puertos/lector-kardex';
import { RELOJ } from './aplicacion/puertos/reloj';
import { REPO_INSCRIPCIONES } from './aplicacion/puertos/repo-inscripciones';
import { ARANCELES, ARANCELES_VIGENTES } from './dominio/aranceles';
import { InscripcionesController } from './http/inscripciones.controller';
import { OfertaController } from './http/oferta.controller';
import { ReglaIncumplidaFilter } from './http/regla-incumplida.filter';
import { InscripcionesJsonRepositorio } from './infraestructura/inscripciones-json.repositorio';
import { InscripcionesSqliteRepositorio } from './infraestructura/inscripciones-sqlite.repositorio';
import { KardexDesdeHistorial } from './infraestructura/kardex-desde-historial';
import { RelojDelSistema } from './infraestructura/reloj-del-sistema';

// Contexto Inscripción (núcleo, hexagonal). Usa la API pública de otros contextos a través de sus puertos.
@Module({
  imports: [IdentidadModule, OfertaModule, PagosModule, NotificacionesModule, HistorialModule],
  controllers: [InscripcionesController, OfertaController],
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
    { provide: RELOJ, useClass: RelojDelSistema },
    { provide: LECTOR_KARDEX, useClass: KardexDesdeHistorial },
    { provide: CATALOGO, useExisting: OfertaRepositorio },
    { provide: DIRECTORIO, useExisting: UsuariosRepositorio },
    { provide: COBROS, useExisting: PagosService },
    { provide: ARANCELES, useValue: ARANCELES_VIGENTES },
    { provide: APP_FILTER, useClass: ReglaIncumplidaFilter },
  ],
  exports: [REPO_INSCRIPCIONES], // API pública: consultar inscripciones (la usan los reportes)
})
export class InscripcionesModule {}
CUPO_FIN
echo "✓ creado      src/inscripciones/inscripciones.module.ts"

# El contexto Reportes.
[ ! -e "src/reportes/reportes.module.ts" ] || falla "src/reportes/reportes.module.ts ya existe"
mkdir -p "$(dirname "src/reportes/reportes.module.ts")"
cat > "src/reportes/reportes.module.ts" <<'CUPO_FIN'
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
CUPO_FIN
echo "✓ creado      src/reportes/reportes.module.ts"

# El módulo raíz ya solo importa los módulos de cada contexto: un monolito modular.
[ -f "src/app.module.ts" ] || falla "src/app.module.ts no existe"
cat > "src/app.module.ts" <<'CUPO_FIN'
import { Module } from '@nestjs/common';
import { IdentidadModule } from './auth/identidad.module';
import { ConfiguracionModule } from './config/configuracion.module';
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
CUPO_FIN
echo "✓ reemplazado src/app.module.ts"

# La prueba de la Sesión 1 lista los controladores: el de la oferta cambió de carpeta.
editar "test/soluciones/s01-principios.spec.ts" <<'JS'
buscar = "      'src/oferta/oferta.controller.ts',\n";
poner = "      'src/inscripciones/http/oferta.controller.ts',\n";
JS
echo "✓ editado     test/soluciones/s01-principios.spec.ts"

# ==================================================================================================
# Cierre · Paso 7 de la guía · Que el modelo del legado no vuelva a filtrarse
# ==================================================================================================

# El problema del legado está resuelto: las pruebas que pasaban porque existía se retiran.
[ -f "test/problemas/s07-legado.spec.ts" ] || falla "test/problemas/s07-legado.spec.ts no existe"
rm "test/problemas/s07-legado.spec.ts"
rmdir -p "$(dirname "test/problemas/s07-legado.spec.ts")" 2>/dev/null || true
echo "✓ borrado     test/problemas/s07-legado.spec.ts"

# Prueban la traducción de la ACL y vigilan que el modelo del legado no se filtre fuera de ella.
[ ! -e "test/soluciones/s07-legado.spec.ts" ] || falla "test/soluciones/s07-legado.spec.ts ya existe"
mkdir -p "$(dirname "test/soluciones/s07-legado.spec.ts")"
cat > "test/soluciones/s07-legado.spec.ts" <<'CUPO_FIN'
// SESIÓN 7 · Refactorización hacia mejor arquitectura — las soluciones
import { Inject, Injectable } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  codigoParaElLegado,
  estadoDeCupo,
  siglaDeCupo,
  traducirKardex,
} from '../../src/historial/infraestructura/sistema-academico.acl';
import { PagosModule } from '../../src/pagos/pagos.module';
import { PagosService } from '../../src/pagos/pagos.service';
import { PASARELA } from '../../src/pagos/pasarela';
import { archivosTs, fuente } from '../ayudas/entorno';

describe('Sesión 7 · Legado y módulos', () => {
  it('Solución · S7 · la capa anticorrupción traduce el modelo del legado al lenguaje de Cupo', () => {
    expect(codigoParaElLegado('2025-1004')).toBe('20251004');
    expect(siglaDeCupo('SIS111')).toBe('SIS-111');
    expect(['APROB', 'REPROB', 'ABAND', 'CONV'].map(estadoDeCupo)).toEqual(['APROBADA', 'REPROBADA', 'ABANDONADA', 'CONVALIDADA']);

    const kardex = traducirKardex('COD_EST;SIGLA;NOTA;ESTADO;GESTION\n20251004;SIS111;0;CONV;2025-2\n20251004;MAT101;38;REPROB;2026-1\n');
    expect(kardex.materias[0]).toEqual({ sigla: 'SIS-111', nota: 0, estado: 'CONVALIDADA', gestion: '2025-2' });
    expect(kardex.siglasAprobadas()).toEqual(['SIS-111']); // convalidada cuenta como aprobada
  });

  it('Solución · S7 · si el legado manda algo que no conocemos, la capa anticorrupción falla con un mensaje claro', () => {
    expect(() => estadoDeCupo('EQUIV')).toThrow('Estado del sistema académico no reconocido: "EQUIV"');
    expect(() => siglaDeCupo('sis-111')).toThrow('Sigla del sistema académico no reconocida: "sis-111"');
  });

  it('Solución · S7 · el modelo del legado vive en un solo archivo: la capa anticorrupción', () => {
    const conModeloDelLegado = archivosTs('src').filter((f) => /\b(APROB|REPROB|ABAND|CONV)\b/.test(fuente(f)));
    expect(conModeloDelLegado).toEqual(['src/historial/infraestructura/sistema-academico.acl.ts']);
    const traducenSiglas = archivosTs('src').filter((f) => /\.slice\(0, 3\)|replace\('-', ''\)/.test(fuente(f)));
    expect(traducenSiglas).toEqual([]);
  });

  it('Solución · S7 · cada contexto es un módulo de Nest; AppModule solo los reúne', () => {
    const modulos = archivosTs('src').filter((f) => f.endsWith('.module.ts') && f !== 'src/app.module.ts');
    expect(modulos.sort()).toEqual([
      'src/auth/identidad.module.ts',
      'src/config/configuracion.module.ts',
      'src/historial/historial.module.ts',
      'src/inscripciones/inscripciones.module.ts',
      'src/notificaciones/notificaciones.module.ts',
      'src/oferta/oferta.module.ts',
      'src/pagos/pagos.module.ts',
      'src/reportes/reportes.module.ts',
    ]);
    expect(fuente('src/app.module.ts')).not.toMatch(/providers:|controllers:/);
  });

  it('Solución · S7 · un módulo solo deja usar lo que exporta: la pasarela es privada de Pagos', async () => {
    @Injectable()
    class UsaPagos {
      constructor(readonly pagos: PagosService) {}
    }
    @Injectable()
    class Intruso {
      constructor(@Inject(PASARELA) readonly pasarela: unknown) {}
    }
    const permitido = await Test.createTestingModule({ imports: [PagosModule], providers: [UsaPagos] }).compile();
    expect(permitido.get(UsaPagos).pagos).toBeInstanceOf(PagosService);
    await expect(Test.createTestingModule({ imports: [PagosModule], providers: [Intruso] }).compile()).rejects.toThrow(
      /can't resolve dependencies of the Intruso/,
    );
  });
});
CUPO_FIN
echo "✓ creado      test/soluciones/s07-legado.spec.ts"

# La decisión queda registrada: por qué una capa anticorrupción y qué se paga por ella.
[ ! -e "docs/adr/0005-capa-anticorrupcion.md" ] || falla "docs/adr/0005-capa-anticorrupcion.md ya existe"
mkdir -p "$(dirname "docs/adr/0005-capa-anticorrupcion.md")"
cat > "docs/adr/0005-capa-anticorrupcion.md" <<'CUPO_FIN'
# ADR-0005 · Una capa anticorrupción entre Cupo y el sistema académico

- **Estado:** Aceptada (completa la parte pendiente del ADR-0004)
- **Fecha:** 2026-11-04
- **Atributos de calidad afectados:** interoperabilidad, mantenibilidad, corrección

## Contexto

El ADR-0004 decidió consultar al legado en cada operación y dejó pendiente proteger a Cupo de su modelo. Al empezar la Sesión 7, ese modelo se filtraba: el kardex mostraba `CONV` y `ABAND` crudos, las siglas se traducían en dos archivos de dos formas (`slice(0, 3) + '-'` y `replace('-', '')`), dos clientes hablaban con el legado por su cuenta y Diego, estudiante de traspaso, no podía inscribirse a SIS-112 porque nadie entendía `CONV`.

## Opciones consideradas

1. **Seguir conformistas** y corregir cada traducción donde aparezca. Barato hoy; el modelo ajeno sigue entrando.
2. **Copiar el kardex** a una base propia cada noche. Resuelve la traducción, pero los datos se desactualizan el día de inscripciones.
3. **Una capa anticorrupción** en un contexto propio (Historial académico): el único lugar que conoce el modelo del legado.

## Decisión

Usamos una **capa anticorrupción** (`src/historial/infraestructura/sistema-academico.acl.ts`) detrás del puerto `HistorialAcademico`. Los consumidores se pasaron uno por uno (Strangler Fig): primero `GET /api/kardex`, después los prerrequisitos; al final se borró el cliente viejo. Una materia `CONVALIDADA` cuenta como aprobada (regla de `Kardex.siglasAprobadas()`).

## Consecuencias

- **Gana:** una sola puerta al legado; Diego se inscribe; si el legado manda un estado desconocido, falla con un mensaje claro en un solo lugar.
- **Paga:** un contexto, un puerto y un módulo de Nest más.
- **Riesgos:** que alguien vuelva a llamar al legado sin pasar por la ACL. Lo impiden el módulo (el cliente no se exporta) y la prueba `Solución · S7 · el modelo del legado vive en un solo archivo`.
- **Pendiente:** timeout y caché cuando el legado no responde (Sesión 10).
CUPO_FIN
echo "✓ creado      docs/adr/0005-capa-anticorrupcion.md"

# El índice de ADR suma la decisión nueva.
editar "docs/adr/README.md" <<'JS'
buscar = "| [0004](0004-integracion-con-el-sistema-academico.md) | Leer el kardex del sistema académico legado, sin modificarlo | Aceptada |\n";
poner = "| [0004](0004-integracion-con-el-sistema-academico.md) | Leer el kardex del sistema académico legado, sin modificarlo | Aceptada |\n| [0005](0005-capa-anticorrupcion.md) | Una capa anticorrupción entre Cupo y el sistema académico | Aceptada |\n";
JS
echo "✓ editado     docs/adr/README.md"

# Cupo cierra la Sesión 7: pasa a la versión 0.7.0.
editar "package.json" <<'JS'
buscar = "\"version\": \"0.6.0\"";
poner = "\"version\": \"0.7.0\"";
JS
echo "✓ editado     package.json"

echo
echo "Listo. Comprueba con:"
echo "  pnpm test                   → 98 de 98"
echo "  pnpm test:soluciones        → 46 de 46"
