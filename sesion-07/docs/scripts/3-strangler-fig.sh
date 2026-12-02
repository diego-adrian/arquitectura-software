#!/usr/bin/env bash
# 3 · Strangler Fig · Sesión 7 · Mejorar sin reescribir desde cero
# Pasa los consumidores del legado a la capa anticorrupción, uno por uno: primero el kardex, después
# los prerrequisitos. Al final quita lo viejo. Diego ya puede inscribirse a SIS-112.
# Uso, desde la carpeta de Cupo (inicio/):  bash ../docs/scripts/3-strangler-fig.sh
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
[ -f src/historial/infraestructura/sistema-academico.acl.ts ] || falla "Primero aplica 2-capa-anticorrupcion.sh."
[ -f src/inscripciones/infraestructura/kardex-legado.client.ts ] || falla "El Strangler Fig ya está aplicado: no hay nada que hacer."


# ==================================================================================================
# Consumidor 1 · Paso 3 de la guía · Estrangular el primer consumidor: el endpoint del kardex
# ==================================================================================================

# El servicio del kardex pasa al contexto Historial.
[ -f "src/kardex/kardex.service.ts" ] && [ ! -e "src/historial/aplicacion/kardex.service.ts" ] || falla "no se puede mover src/kardex/kardex.service.ts a src/historial/aplicacion/kardex.service.ts"
mkdir -p "$(dirname "src/historial/aplicacion/kardex.service.ts")"
mv "src/kardex/kardex.service.ts" "src/historial/aplicacion/kardex.service.ts"
rmdir -p "$(dirname "src/kardex/kardex.service.ts")" 2>/dev/null || true
echo "✓ movido      src/kardex/kardex.service.ts → src/historial/aplicacion/kardex.service.ts"

# Deja de traducir el CSV por su cuenta: pide el kardex al puerto HISTORIAL, ya traducido. Primer
# consumidor estrangulado.
[ -f "src/historial/aplicacion/kardex.service.ts" ] || falla "src/historial/aplicacion/kardex.service.ts no existe"
cat > "src/historial/aplicacion/kardex.service.ts" <<'CUPO_FIN'
import { Inject, Injectable } from '@nestjs/common';
import { UsuariosRepositorio } from '../../usuarios/usuarios.repositorio';
import { HISTORIAL, HistorialAcademico } from './historial-academico';

// Capa de negocio: el kardex del estudiante, ya traducido por la capa anticorrupción.
@Injectable()
export class KardexService {
  constructor(
    private readonly usuarios: UsuariosRepositorio,
    @Inject(HISTORIAL) private readonly historial: HistorialAcademico,
  ) {}

  async kardexDe(estudianteId: string) {
    const usuario = this.usuarios.buscarPorId(estudianteId);
    const kardex = await this.historial.kardexDe(usuario.codigo);
    return { codigo: usuario.codigo, nombre: usuario.nombre, materias: kardex.materias };
  }
}
CUPO_FIN
echo "✓ reemplazado src/historial/aplicacion/kardex.service.ts"

# El controlador también pasa a Historial.
[ -f "src/kardex/kardex.controller.ts" ] && [ ! -e "src/historial/http/kardex.controller.ts" ] || falla "no se puede mover src/kardex/kardex.controller.ts a src/historial/http/kardex.controller.ts"
mkdir -p "$(dirname "src/historial/http/kardex.controller.ts")"
mv "src/kardex/kardex.controller.ts" "src/historial/http/kardex.controller.ts"
rmdir -p "$(dirname "src/kardex/kardex.controller.ts")" 2>/dev/null || true
echo "✓ movido      src/kardex/kardex.controller.ts → src/historial/http/kardex.controller.ts"

# Se actualizan sus imports.
[ -f "src/historial/http/kardex.controller.ts" ] || falla "src/historial/http/kardex.controller.ts no existe"
cat > "src/historial/http/kardex.controller.ts" <<'CUPO_FIN'
import { Controller, Get, UseGuards } from '@nestjs/common';
import { SesionActual } from '../../auth/sesion-actual.decorator';
import { SesionGuard } from '../../auth/sesion.guard';
import { Sesion } from '../../auth/sesiones';
import { KardexService } from '../aplicacion/kardex.service';

@Controller('api')
@UseGuards(SesionGuard)
export class KardexController {
  constructor(private readonly servicio: KardexService) {}

  @Get('kardex')
  kardex(@SesionActual() sesion: Sesion) {
    return this.servicio.kardexDe(sesion.id);
  }
}
CUPO_FIN
echo "✓ reemplazado src/historial/http/kardex.controller.ts"

# El módulo importa ambos desde su nuevo lugar.
editar "src/app.module.ts" <<'JS'
buscar = "import { KardexController } from './kardex/kardex.controller';\nimport { KardexService } from './kardex/kardex.service';\n";
poner = "import { KardexController } from './historial/http/kardex.controller';\nimport { KardexService } from './historial/aplicacion/kardex.service';\n";
JS
echo "✓ editado     src/app.module.ts"

# La caracterización detecta el cambio: ABAND ahora se muestra ABANDONADA. Es un cambio buscado, y
# se actualiza a conciencia.
editar "test/caracterizacion/kardex.spec.ts" <<'JS'
buscar = "    { sigla: 'ING-101', nota: 0, estado: 'ABAND', gestion: '2024-1' },";
poner = "    { sigla: 'ING-101', nota: 0, estado: 'ABANDONADA', gestion: '2024-1' }, // cambio buscado (S7): antes 'ABAND'";
JS
echo "✓ editado     test/caracterizacion/kardex.spec.ts"

# Lo mismo con CONV, que ahora es CONVALIDADA.
editar "test/caracterizacion/kardex.spec.ts" <<'JS'
buscar = "    { sigla: 'SIS-111', nota: 0, estado: 'CONV', gestion: '2025-2' },\n    { sigla: 'MAT-101', nota: 0, estado: 'CONV', gestion: '2025-2' },";
poner = "    // cambio buscado (S7): antes 'CONV'\n    { sigla: 'SIS-111', nota: 0, estado: 'CONVALIDADA', gestion: '2025-2' },\n    { sigla: 'MAT-101', nota: 0, estado: 'CONVALIDADA', gestion: '2025-2' },";
JS
echo "✓ editado     test/caracterizacion/kardex.spec.ts"

# La traducción de estados pasa a ser comportamiento prometido: entra al contrato, marcada "desde
# s07".
editar "test/contrato/contrato.spec.ts" <<'JS'
buscar = "      expect(r.body.materias).toContainEqual({ sigla: 'SIS-211', nota: 45, estado: 'REPROBADA', gestion: '2026-1' });\n    });\n";
poner = "      expect(r.body.materias).toContainEqual({ sigla: 'SIS-211', nota: 45, estado: 'REPROBADA', gestion: '2026-1' });\n    });\n\n    it('traduce los estados del legado: convalidada y abandonada (desde s07)', async () => {\n      const [tokenDiego, tokenCarla] = [await e.entrar(DIEGO), await e.entrar(CARLA)];\n      const diego = await e.http().get('/api/kardex').set('authorization', `Bearer ${tokenDiego}`).expect(200);\n      expect(diego.body.materias.map((m: any) => m.estado)).toEqual(['CONVALIDADA', 'CONVALIDADA']);\n      const carla = await e.http().get('/api/kardex').set('authorization', `Bearer ${tokenCarla}`).expect(200);\n      expect(carla.body.materias).toContainEqual({ sigla: 'ING-101', nota: 0, estado: 'ABANDONADA', gestion: '2024-1' });\n    });\n";
JS
echo "✓ editado     test/contrato/contrato.spec.ts"

# La prueba de la Sesión 1 lista los controladores: el del kardex cambió de carpeta.
editar "test/soluciones/s01-principios.spec.ts" <<'JS'
buscar = "      'src/inscripciones/http/inscripciones.controller.ts',\n      'src/kardex/kardex.controller.ts',\n";
poner = "      'src/historial/http/kardex.controller.ts',\n      'src/inscripciones/http/inscripciones.controller.ts',\n";
JS
echo "✓ editado     test/soluciones/s01-principios.spec.ts"

# ==================================================================================================
# Consumidor 2 · Paso 4 de la guía · Estrangular el segundo consumidor: los prerrequisitos
# ==================================================================================================

# Un adaptador del puerto LectorKardex que usa el historial ya traducido. Así los prerrequisitos ven
# las convalidadas como aprobadas.
[ ! -e "src/inscripciones/infraestructura/kardex-desde-historial.ts" ] || falla "src/inscripciones/infraestructura/kardex-desde-historial.ts ya existe"
mkdir -p "$(dirname "src/inscripciones/infraestructura/kardex-desde-historial.ts")"
cat > "src/inscripciones/infraestructura/kardex-desde-historial.ts" <<'CUPO_FIN'
import { Inject, Injectable } from '@nestjs/common';
import { HISTORIAL, HistorialAcademico } from '../../historial/aplicacion/historial-academico';
import { LectorKardex } from '../aplicacion/puertos/lector-kardex';

// Adaptador: los prerrequisitos se validan con el historial académico, ya traducido por la ACL.
@Injectable()
export class KardexDesdeHistorial implements LectorKardex {
  constructor(@Inject(HISTORIAL) private readonly historial: HistorialAcademico) {}

  async siglasAprobadas(codigoEstudiante: string): Promise<string[]> {
    return (await this.historial.kardexDe(codigoEstudiante)).siglasAprobadas();
  }
}
CUPO_FIN
echo "✓ creado      src/inscripciones/infraestructura/kardex-desde-historial.ts"

# El módulo importa el adaptador nuevo en lugar del cliente viejo…
editar "src/app.module.ts" <<'JS'
buscar = "import { KardexLegadoClient } from './inscripciones/infraestructura/kardex-legado.client';\n";
poner = "import { KardexDesdeHistorial } from './inscripciones/infraestructura/kardex-desde-historial';\n";
JS
echo "✓ editado     src/app.module.ts"

# …y lo conecta: segundo consumidor estrangulado.
editar "src/app.module.ts" <<'JS'
buscar = "    { provide: LECTOR_KARDEX, useClass: KardexLegadoClient },\n";
poner = "    { provide: LECTOR_KARDEX, useClass: KardexDesdeHistorial },\n";
JS
echo "✓ editado     src/app.module.ts"

# Las siglas ya llegan con guion, traducidas por la ACL: se corrige el comentario…
editar "src/inscripciones/dominio/reglas.ts" <<'JS'
buscar = "// `aprobadas` llega con las siglas del sistema académico (sin guion: \"SIS111\")";
poner = "// `aprobadas` llega con las siglas de Cupo (\"SIS-111\"): la capa anticorrupción ya las tradujo";
JS
echo "✓ editado     src/inscripciones/dominio/reglas.ts"

# …y se borra el replace('-', ''), que compensaba el formato del legado dentro del dominio.
editar "src/inscripciones/dominio/reglas.ts" <<'JS'
buscar = "      if (!aprobadas.includes(pre.replace('-', ''))) {";
poner = "      if (!aprobadas.includes(pre)) {";
JS
echo "✓ editado     src/inscripciones/dominio/reglas.ts"

# El puerto ahora promete siglas en el formato de Cupo, aprobadas o convalidadas.
editar "src/inscripciones/aplicacion/puertos/lector-kardex.ts" <<'JS'
buscar = "  // Siglas de las materias aprobadas, tal como las escribe el sistema académico (p. ej. \"SIS111\")";
poner = "  // Siglas de las materias aprobadas o convalidadas, en el formato de Cupo (p. ej. \"SIS-111\")";
JS
echo "✓ editado     src/inscripciones/aplicacion/puertos/lector-kardex.ts"

# Las pruebas de la Sesión 1 usaban siglas del legado (sin guion): pasan al formato de Cupo.
editar "test/soluciones/s01-principios.spec.ts" <<'JS'
buscar = "new KardexFalso(['SIS111', 'MAT101', 'SIS112', 'MAT102'])";
poner = "new KardexFalso(['SIS-111', 'MAT-101', 'SIS-112', 'MAT-102'])";
JS
echo "✓ editado     test/soluciones/s01-principios.spec.ts"

# Lo mismo en otra prueba de la Sesión 1.
editar "test/soluciones/s01-principios.spec.ts" <<'JS'
buscar = "prerrequisitos: ['SIS-112'] }], ['SIS111'])";
poner = "prerrequisitos: ['SIS-112'] }], ['SIS-111'])";
JS
echo "✓ editado     test/soluciones/s01-principios.spec.ts"

# Y en las pruebas del agregado de la Sesión 5.
editar "test/soluciones/s05-dominio.spec.ts" <<'JS'
buscar = "crear([sis211, sis221], {}, ['SIS112'])";
poner = "crear([sis211, sis221], {}, ['SIS-112'])";
JS
echo "✓ editado     test/soluciones/s05-dominio.spec.ts"

# Una más de la Sesión 5.
editar "test/soluciones/s05-dominio.spec.ts" <<'JS'
buscar = "const ok = crear([sis211], {}, ['SIS112']);";
poner = "const ok = crear([sis211], {}, ['SIS-112']);";
JS
echo "✓ editado     test/soluciones/s05-dominio.spec.ts"

# Cambio buscado: Diego ya puede inscribirse a SIS-112. La caracterización se actualiza a
# conciencia.
editar "test/caracterizacion/kardex.spec.ts" <<'JS'
buscar = "  [DIEGO, 'SIS-112-A', 400], // convalidó SIS-111 (CONV)";
poner = "  [DIEGO, 'SIS-112-A', 201], // cambio buscado (S7): convalidó SIS-111; antes 400";
JS
echo "✓ editado     test/caracterizacion/kardex.spec.ts"

# El defecto que destapó la Sesión 1 queda corregido y protegido por el contrato.
editar "test/contrato/contrato.spec.ts" <<'JS'
buscar = "    it('una segunda inscripción en la misma gestión: 409', async () => {\n";
poner = "    it('una materia convalidada cuenta como aprobada: Diego entra a SIS-112 (desde s07)', async () => {\n      await inscribir(await e.entrar(DIEGO), ['SIS-112-A']).expect(201);\n    });\n\n    it('una segunda inscripción en la misma gestión: 409', async () => {\n";
JS
echo "✓ editado     test/contrato/contrato.spec.ts"

# ==================================================================================================
# Quitar lo viejo · Paso 5 de la guía · Quitar lo viejo: nadie más habla con el legado por su cuenta
# ==================================================================================================

# Ya nadie lo usa: los prerrequisitos leen el historial. Lo viejo se quita cuando ya está
# estrangulado.
[ -f "src/inscripciones/infraestructura/kardex-legado.client.ts" ] || falla "src/inscripciones/infraestructura/kardex-legado.client.ts no existe"
rm "src/inscripciones/infraestructura/kardex-legado.client.ts"
rmdir -p "$(dirname "src/inscripciones/infraestructura/kardex-legado.client.ts")" 2>/dev/null || true
echo "✓ borrado     src/inscripciones/infraestructura/kardex-legado.client.ts"

# El cliente queda solo en traer el CSV tal como llega; traducir (incluido el código del estudiante)
# es trabajo de la ACL.
[ -f "src/historial/infraestructura/sistema-academico.client.ts" ] || falla "src/historial/infraestructura/sistema-academico.client.ts no existe"
cat > "src/historial/infraestructura/sistema-academico.client.ts" <<'CUPO_FIN'
import { Injectable } from '@nestjs/common';

// Capa de datos: trae el kardex del sistema académico legado, tal como lo entrega (CSV).
// No traduce nada: de eso se encarga la capa anticorrupción.
@Injectable()
export class SistemaAcademicoClient {
  async kardexCsv(codigoDelLegado: string): Promise<string> {
    const url = process.env.LEGADO_URL || 'http://localhost:4001';
    const respuesta = await fetch(`${url}/sia/kardex?cod=${codigoDelLegado}`);
    return respuesta.text();
  }
}
CUPO_FIN
echo "✓ reemplazado src/historial/infraestructura/sistema-academico.client.ts"

echo
echo "Listo. Comprueba con:"
echo "  pnpm test:caracterizacion   → 10 de 10"
echo "  pnpm test:contrato          → 32 de 32"
echo "  pnpm test:problemas         → 10 de 13 (las 3 que fallan son problemas resueltos)"
