#!/usr/bin/env bash
# 1 · Tests de caracterización · Sesión 7 · Mejorar sin reescribir desde cero
# Agrega la red de seguridad a Cupo: un archivo de pruebas nuevo y dos cambios en package.json.
# No toca ni una línea de src/.
# Uso, desde la carpeta de Cupo (inicio/):  bash ../docs/scripts/1-caracterizacion.sh
set -euo pipefail

SPEC=test/caracterizacion/kardex.spec.ts

# 1) Comprobar que estamos en Cupo y que el script no se aplicó antes
if [ ! -f package.json ] || ! grep -q '"name": "cupo"' package.json; then
  echo "✗ Ejecuta el script desde la carpeta de Cupo, donde está package.json." >&2
  exit 1
fi
if [ -e "$SPEC" ] || grep -q 'caracterizacion' package.json; then
  echo "✗ La caracterización ya está agregada: no hay nada que hacer." >&2
  exit 1
fi

# 2) Cambio 1: crear el archivo de pruebas (todo lo que está entre <<'TS' y TS se copia tal cual)
mkdir -p test/caracterizacion
cat > "$SPEC" <<'TS'
// TESTS DE CARACTERIZACIÓN (Michael Feathers, Working Effectively with Legacy Code)
// Registran lo que Cupo HACE HOY con el kardex, no lo que debería hacer. Se escriben ANTES de tocar el código.
// Si un cambio altera el comportamiento, estas pruebas fallan y te obligan a decidir:
// ¿era un cambio buscado (y actualizas la prueba a conciencia) o un error (y lo arreglas)?
import { ANA, CARLA, DIEGO, Entorno, levantar, LUIS } from '../ayudas/entorno';

const KARDEX: Record<string, unknown[]> = {
  [ANA]: [
    { sigla: 'SIS-111', nota: 71, estado: 'APROBADA', gestion: '2025-1' },
    { sigla: 'MAT-101', nota: 64, estado: 'APROBADA', gestion: '2025-1' },
    { sigla: 'FHC-101', nota: 80, estado: 'APROBADA', gestion: '2025-1' },
    { sigla: 'SIS-112', nota: 58, estado: 'APROBADA', gestion: '2025-2' },
    { sigla: 'MAT-102', nota: 55, estado: 'APROBADA', gestion: '2025-2' },
    { sigla: 'SIS-211', nota: 45, estado: 'REPROBADA', gestion: '2026-1' },
  ],
  [LUIS]: [
    { sigla: 'SIS-111', nota: 51, estado: 'APROBADA', gestion: '2026-1' },
    { sigla: 'MAT-101', nota: 38, estado: 'REPROBADA', gestion: '2026-1' },
  ],
  [CARLA]: [
    { sigla: 'SIS-111', nota: 90, estado: 'APROBADA', gestion: '2023-1' },
    { sigla: 'MAT-101', nota: 77, estado: 'APROBADA', gestion: '2023-1' },
    { sigla: 'SIS-112', nota: 85, estado: 'APROBADA', gestion: '2023-2' },
    { sigla: 'MAT-102', nota: 70, estado: 'APROBADA', gestion: '2023-2' },
    { sigla: 'SIS-211', nota: 81, estado: 'APROBADA', gestion: '2024-1' },
    { sigla: 'SIS-221', nota: 76, estado: 'APROBADA', gestion: '2024-1' },
    { sigla: 'ING-101', nota: 0, estado: 'ABAND', gestion: '2024-1' },
  ],
  [DIEGO]: [
    { sigla: 'SIS-111', nota: 0, estado: 'CONV', gestion: '2025-2' },
    { sigla: 'MAT-101', nota: 0, estado: 'CONV', gestion: '2025-2' },
  ],
};

// [estudiante, paralelo, respuesta de hoy]
const PRERREQUISITOS: [string, string, number][] = [
  [ANA, 'SIS-221-A', 201], // aprobó SIS-112
  [ANA, 'SIS-311-A', 400], // reprobó SIS-211
  [LUIS, 'SIS-112-A', 201], // aprobó SIS-111 con 51
  [LUIS, 'SIS-211-B', 400], // no tiene SIS-112
  [CARLA, 'SIS-311-A', 201], // aprobó SIS-211
  [DIEGO, 'SIS-112-A', 400], // convalidó SIS-111 (CONV)
];

describe('Caracterización · kardex y prerrequisitos', () => {
  let e: Entorno;
  beforeEach(async () => (e = await levantar()));
  afterEach(() => e.cerrar());

  it.each(Object.keys(KARDEX))('Caracterización · el kardex de %s', async (codigo) => {
    const token = await e.entrar(codigo);
    const r = await e.http().get('/api/kardex').set('authorization', `Bearer ${token}`).expect(200);
    expect(r.body.materias).toEqual(KARDEX[codigo]);
  });

  it.each(PRERREQUISITOS)('Caracterización · %s se inscribe a %s: responde %i', async (codigo, paralelo, estado) => {
    const token = await e.entrar(codigo);
    await e.http().post('/api/inscripciones').set('authorization', `Bearer ${token}`).send({ paralelos: [paralelo] }).expect(estado);
  });
});
TS
echo "✓ creado $SPEC"

# 3) Cambios 2 y 3: el proyecto de Jest y el comando en package.json
node - <<'JS'
const fs = require('fs');
let pkg = fs.readFileSync('package.json', 'utf8');

// Cambio 2: el proyecto "caracterizacion", justo antes del proyecto "soluciones"
const antes1 = '      {\n        "displayName": { "name": "soluciones"';
const proyecto = String.raw`      {
        "displayName": { "name": "caracterizacion", "color": "yellow" },
        "moduleFileExtensions": ["js", "json", "ts"],
        "rootDir": ".",
        "testMatch": ["<rootDir>/test/caracterizacion/**/*.spec.ts"],
        "transform": { "^.+\\.ts$": "ts-jest" },
        "testEnvironment": "node"
      },
`;

// Cambio 3: el comando pnpm test:caracterizacion
const antes2 = '"test:soluciones": "jest --selectProjects soluciones"';
const despues2 = antes2 + ',\n    "test:caracterizacion": "jest --selectProjects caracterizacion"';

for (const a of [antes1, antes2]) {
  if (!pkg.includes(a)) { console.error('✗ package.json no tiene lo esperado: ' + a.trim()); process.exit(1); }
}
pkg = pkg.replace(antes1, proyecto + antes1).replace(antes2, despues2);
JSON.parse(pkg); // si el JSON quedara mal escrito, falla aquí y no se guarda nada
fs.writeFileSync('package.json', pkg);
console.log('✓ package.json: proyecto y comando caracterizacion');
JS

echo
echo "Listo. Comprueba con:"
echo "  pnpm test:caracterizacion   → 10 de 10"
echo "  pnpm test:contrato          → 30 de 30"
echo "  git diff --stat src/        → sin cambios"
