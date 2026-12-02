#!/usr/bin/env bash
# 2 · Capa anticorrupción · Sesión 7 · Mejorar sin reescribir desde cero
# Construye la traducción del legado en un solo lugar (src/historial/) y la conecta, todavía sin que
# nadie la use. No cambia lo que ve el usuario: la caracterización sigue igual.
# Uso, desde la carpeta de Cupo (inicio/):  bash ../docs/scripts/2-capa-anticorrupcion.sh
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
[ -f test/caracterizacion/kardex.spec.ts ] || falla "Primero aplica 1-caracterizacion.sh: sin red de seguridad no se toca el código."
[ ! -e src/historial/infraestructura/sistema-academico.acl.ts ] || falla "La capa anticorrupción ya está creada: no hay nada que hacer."


# ==================================================================================================
# Paso 2 de la guía · Construir la traducción en un solo lugar (todavía sin usarla)
# ==================================================================================================

# El kardex en el lenguaje de Cupo (APROBADA, CONVALIDADA, siglas con guion). Aquí vive la regla
# "una convalidada cuenta como aprobada".
[ ! -e "src/historial/dominio/kardex.ts" ] || falla "src/historial/dominio/kardex.ts ya existe"
mkdir -p "$(dirname "src/historial/dominio/kardex.ts")"
cat > "src/historial/dominio/kardex.ts" <<'CUPO_FIN'
// El kardex en el lenguaje de Cupo (ver docs/dominio/lenguaje-ubicuo.md).
export type EstadoDeMateria = 'APROBADA' | 'REPROBADA' | 'ABANDONADA' | 'CONVALIDADA';

export interface MateriaCursada {
  sigla: string; // con guion: SIS-111
  nota: number;
  estado: EstadoDeMateria;
  gestion: string;
}

export class Kardex {
  constructor(readonly materias: MateriaCursada[]) {}

  // Una materia convalidada cuenta como aprobada (reglamento de traspasos).
  siglasAprobadas(): string[] {
    return this.materias.filter((m) => m.estado === 'APROBADA' || m.estado === 'CONVALIDADA').map((m) => m.sigla);
  }
}
CUPO_FIN
echo "✓ creado      src/historial/dominio/kardex.ts"

# El puerto del historial: quien lo use recibe el kardex ya traducido, sin saber que existe un
# legado.
[ ! -e "src/historial/aplicacion/historial-academico.ts" ] || falla "src/historial/aplicacion/historial-academico.ts ya existe"
mkdir -p "$(dirname "src/historial/aplicacion/historial-academico.ts")"
cat > "src/historial/aplicacion/historial-academico.ts" <<'CUPO_FIN'
import { Kardex } from '../dominio/kardex';

// Puerto: el historial académico, ya en el lenguaje de Cupo. Lo usan el kardex y los prerrequisitos.
export const HISTORIAL = 'HISTORIAL';

export interface HistorialAcademico {
  kardexDe(codigoEstudiante: string): Promise<Kardex>;
}
CUPO_FIN
echo "✓ creado      src/historial/aplicacion/historial-academico.ts"

# El cliente que trae el CSV del legado pasa al contexto Historial, que va a ser su único dueño.
[ -f "src/kardex/sistema-academico.client.ts" ] && [ ! -e "src/historial/infraestructura/sistema-academico.client.ts" ] || falla "no se puede mover src/kardex/sistema-academico.client.ts a src/historial/infraestructura/sistema-academico.client.ts"
mkdir -p "$(dirname "src/historial/infraestructura/sistema-academico.client.ts")"
mv "src/kardex/sistema-academico.client.ts" "src/historial/infraestructura/sistema-academico.client.ts"
rmdir -p "$(dirname "src/kardex/sistema-academico.client.ts")" 2>/dev/null || true
echo "✓ movido      src/kardex/sistema-academico.client.ts → src/historial/infraestructura/sistema-academico.client.ts"

# La capa anticorrupción: el único archivo que conoce el modelo del legado (CSV, APROB, CONV, siglas
# sin guion) y lo traduce. Si llega algo desconocido, falla aquí con un mensaje claro.
[ ! -e "src/historial/infraestructura/sistema-academico.acl.ts" ] || falla "src/historial/infraestructura/sistema-academico.acl.ts ya existe"
mkdir -p "$(dirname "src/historial/infraestructura/sistema-academico.acl.ts")"
cat > "src/historial/infraestructura/sistema-academico.acl.ts" <<'CUPO_FIN'
import { Injectable } from '@nestjs/common';
import { HistorialAcademico } from '../aplicacion/historial-academico';
import { EstadoDeMateria, Kardex } from '../dominio/kardex';
import { SistemaAcademicoClient } from './sistema-academico.client';

// CAPA ANTICORRUPCIÓN (Evans): el ÚNICO lugar de Cupo que conoce el modelo del sistema académico legado.
//   Afuera (legado): CSV con ';', códigos sin guion (20231001, SIS111), estados abreviados (APROB, CONV…)
//   Adentro (Cupo):  el lenguaje ubicuo (2023-1001, SIS-111, APROBADA, CONVALIDADA…)
// Si el legado manda algo que no conocemos, fallamos aquí, con un mensaje claro, en lugar de dejarlo pasar.

const ESTADOS: Record<string, EstadoDeMateria> = {
  APROB: 'APROBADA',
  REPROB: 'REPROBADA',
  ABAND: 'ABANDONADA',
  CONV: 'CONVALIDADA',
};

export function codigoParaElLegado(codigoEstudiante: string): string {
  return codigoEstudiante.replace(/-/g, ''); // 2023-1001 -> 20231001
}

export function siglaDeCupo(siglaDelLegado: string): string {
  const partes = /^([A-Z]{3})(\d{3})$/.exec(siglaDelLegado); // SIS111 -> SIS-111
  if (!partes) {
    throw new Error(`Sigla del sistema académico no reconocida: "${siglaDelLegado}"`);
  }
  return `${partes[1]}-${partes[2]}`;
}

export function estadoDeCupo(estadoDelLegado: string): EstadoDeMateria {
  const estado = ESTADOS[estadoDelLegado];
  if (!estado) {
    throw new Error(`Estado del sistema académico no reconocido: "${estadoDelLegado}"`);
  }
  return estado;
}

// COD_EST;SIGLA;NOTA;ESTADO;GESTION
export function traducirKardex(csv: string): Kardex {
  const materias = csv
    .trim()
    .split('\n')
    .slice(1)
    .filter((linea) => linea.trim().length > 0)
    .map((linea) => {
      const [, sigla, nota, estado, gestion] = linea.split(';');
      return { sigla: siglaDeCupo(sigla), nota: Number(nota), estado: estadoDeCupo(estado), gestion };
    });
  return new Kardex(materias);
}

@Injectable()
export class SistemaAcademicoAcl implements HistorialAcademico {
  constructor(private readonly cliente: SistemaAcademicoClient) {}

  async kardexDe(codigoEstudiante: string): Promise<Kardex> {
    return traducirKardex(await this.cliente.kardexCsv(codigoParaElLegado(codigoEstudiante)));
  }
}
CUPO_FIN
echo "✓ creado      src/historial/infraestructura/sistema-academico.acl.ts"

# El servicio del kardex importa el cliente desde su nuevo lugar.
editar "src/kardex/kardex.service.ts" <<'JS'
buscar = "import { SistemaAcademicoClient } from './sistema-academico.client';";
poner = "import { SistemaAcademicoClient } from '../historial/infraestructura/sistema-academico.client';";
JS
echo "✓ editado     src/kardex/kardex.service.ts"

# El módulo importa el cliente, el puerto y la ACL…
editar "src/app.module.ts" <<'JS'
buscar = "import { SistemaAcademicoClient } from './kardex/sistema-academico.client';\n";
poner = "import { SistemaAcademicoClient } from './historial/infraestructura/sistema-academico.client';\nimport { HISTORIAL } from './historial/aplicacion/historial-academico';\nimport { SistemaAcademicoAcl } from './historial/infraestructura/sistema-academico.acl';\n";
JS
echo "✓ editado     src/app.module.ts"

# …y conecta el puerto con la ACL. Todavía nadie la usa: primero se construye, después se estrangula
# lo viejo.
editar "src/app.module.ts" <<'JS'
buscar = "    SistemaAcademicoClient,\n";
poner = "    SistemaAcademicoClient,\n    { provide: HISTORIAL, useClass: SistemaAcademicoAcl },\n";
JS
echo "✓ editado     src/app.module.ts"

echo
echo "Listo. Comprueba con:"
echo "  pnpm test:caracterizacion   → 10 de 10 (nada cambió afuera)"
echo "  pnpm test:contrato          → 30 de 30"
