#!/usr/bin/env bash
# RÁFAGA CON CURL · Paso 3: limpiar.
# Borra los tokens y los resultados, y vuelve datos/ a la semilla
# (quita los estudiantes R-1 ... R-N y sus inscripciones).
#
# Uso: bash scripts/rafaga-curl/3-reiniciar.sh
set -euo pipefail
cd "$(dirname "$0")/../.."

rm -rf datos
cp -R datos-semilla datos
echo "Datos reiniciados: datos/ vuelve a la semilla, sin estudiantes de la ráfaga ni tokens."
