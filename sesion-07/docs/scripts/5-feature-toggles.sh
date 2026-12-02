#!/usr/bin/env bash
# 5 · Feature toggles (bonus) · Sesión 7 · Mejorar sin reescribir desde cero
# Agrega un interruptor de configuración, CONVALIDADA_CUENTA, que decide si una materia convalidada
# cuenta como aprobada (camino nuevo, encendido por defecto) o no (camino viejo). Sirve para validar
# el cambio por un periodo y volver atrás sin redesplegar.
# Uso, desde la carpeta de Cupo (inicio/):  bash ../docs/scripts/5-feature-toggles.sh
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
[ -f src/inscripciones/inscripciones.module.ts ] || falla "Primero aplica 4-monolito-modular.sh."
! grep -q CONVALIDADA_CUENTA src/config/configuracion.ts || falla "El toggle ya está agregado: no hay nada que hacer."


# ==================================================================================================
# Bonus · el toggle CONVALIDADA_CUENTA
# ==================================================================================================

# La configuración suma el interruptor. Es un booleano: el resto del código no sabe de variables de
# entorno.
editar "src/config/configuracion.ts" <<'JS'
buscar = "  almacen: 'json' | 'sqlite';\n}";
poner = "  almacen: 'json' | 'sqlite';\n  convalidadaCuentaComoAprobada: boolean; // feature toggle CONVALIDADA_CUENTA (S7, bonus)\n}";
JS
echo "✓ editado     src/config/configuracion.ts"

# Se lee y se valida en el mismo lugar que el resto de la configuración. Encendido por defecto; un
# valor desconocido no deja arrancar.
editar "src/config/configuracion.ts" <<'JS'
buscar = "  return { puerto, almacen, carpetaDatos: env.CUPO_DATOS ?? path.join(process.cwd(), 'datos') };";
poner = "  // Feature toggle (S7, bonus): \"si\" (por defecto) = camino nuevo; \"no\" = camino viejo.\n  const convalidada = env.CONVALIDADA_CUENTA ?? 'si';\n  if (convalidada !== 'si' && convalidada !== 'no') {\n    throw new Error(`Configuración inválida: CONVALIDADA_CUENTA debe ser \"si\" o \"no\" (llegó \"${convalidada}\")`);\n  }\n  return {\n    puerto,\n    almacen,\n    carpetaDatos: env.CUPO_DATOS ?? path.join(process.cwd(), 'datos'),\n    convalidadaCuentaComoAprobada: convalidada === 'si',\n  };";
JS
echo "✓ editado     src/config/configuracion.ts"

# El adaptador de los prerrequisitos elige el camino según el toggle. El dominio no cambia: la regla
# nueva sigue en Kardex.siglasAprobadas().
[ -f "src/inscripciones/infraestructura/kardex-desde-historial.ts" ] || falla "src/inscripciones/infraestructura/kardex-desde-historial.ts no existe"
cat > "src/inscripciones/infraestructura/kardex-desde-historial.ts" <<'CUPO_FIN'
import { Inject, Injectable } from '@nestjs/common';
import { CONFIGURACION, Configuracion } from '../../config/configuracion';
import { HISTORIAL, HistorialAcademico } from '../../historial/aplicacion/historial-academico';
import { LectorKardex } from '../aplicacion/puertos/lector-kardex';

// Adaptador: los prerrequisitos se validan con el historial académico, ya traducido por la ACL.
// Feature toggle CONVALIDADA_CUENTA (S7, bonus): elige entre el camino nuevo y el viejo sin redesplegar.
// Cuando el cambio esté validado, se borran el toggle y el camino viejo.
@Injectable()
export class KardexDesdeHistorial implements LectorKardex {
  constructor(
    @Inject(HISTORIAL) private readonly historial: HistorialAcademico,
    @Inject(CONFIGURACION) private readonly config: Configuracion,
  ) {}

  async siglasAprobadas(codigoEstudiante: string): Promise<string[]> {
    const kardex = await this.historial.kardexDe(codigoEstudiante);
    if (this.config.convalidadaCuentaComoAprobada) {
      return kardex.siglasAprobadas(); // camino nuevo: una convalidada cuenta como aprobada
    }
    // camino viejo: solo las aprobadas, como antes de la Sesión 7
    return kardex.materias.filter((m) => m.estado === 'APROBADA').map((m) => m.sigla);
  }
}
CUPO_FIN
echo "✓ reemplazado src/inscripciones/infraestructura/kardex-desde-historial.ts"

# Pruebas de los dos caminos: encendido, Diego entra; apagado, Diego recibe 400 como antes.
[ ! -e "test/soluciones/s07-toggle.spec.ts" ] || falla "test/soluciones/s07-toggle.spec.ts ya existe"
mkdir -p "$(dirname "test/soluciones/s07-toggle.spec.ts")"
cat > "test/soluciones/s07-toggle.spec.ts" <<'CUPO_FIN'
// SESIÓN 7 · Bonus · feature toggle CONVALIDADA_CUENTA
import { leerConfiguracion } from '../../src/config/configuracion';
import { DIEGO, Entorno, levantar } from '../ayudas/entorno';

describe('Sesión 7 · Bonus · feature toggle', () => {
  let e: Entorno | undefined;
  afterEach(async () => {
    await e?.cerrar();
    e = undefined;
    delete process.env.CONVALIDADA_CUENTA;
  });

  async function inscribirDiego(entorno: Entorno) {
    const token = await entorno.entrar(DIEGO);
    return entorno.http().post('/api/inscripciones').set('authorization', `Bearer ${token}`).send({ paralelos: ['SIS-112-A'] });
  }

  it('Solución · S7 · toggle encendido (por defecto): la convalidada cuenta y Diego entra a SIS-112', async () => {
    e = await levantar();
    expect((await inscribirDiego(e)).status).toBe(201);
  });

  it('Solución · S7 · toggle apagado (CONVALIDADA_CUENTA=no): vuelve el camino viejo y Diego recibe 400', async () => {
    process.env.CONVALIDADA_CUENTA = 'no';
    e = await levantar();
    expect((await inscribirDiego(e)).status).toBe(400);
  });

  it('Solución · S7 · el toggle solo acepta "si" o "no", y por defecto está encendido', () => {
    expect(leerConfiguracion({}).convalidadaCuentaComoAprobada).toBe(true);
    expect(leerConfiguracion({ CONVALIDADA_CUENTA: 'no' }).convalidadaCuentaComoAprobada).toBe(false);
    expect(() => leerConfiguracion({ CONVALIDADA_CUENTA: 'tal vez' })).toThrow('CONVALIDADA_CUENTA debe ser "si" o "no"');
  });
});
CUPO_FIN
echo "✓ creado      test/soluciones/s07-toggle.spec.ts"

echo
echo "Listo. Comprueba con:"
echo "  pnpm test:soluciones        → 49 de 49"
echo "  CONVALIDADA_CUENTA=no pnpm start → Diego vuelve a recibir 400"
