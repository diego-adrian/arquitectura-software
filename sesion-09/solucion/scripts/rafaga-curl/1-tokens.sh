#!/usr/bin/env bash
# RÁFAGA CON CURL · Paso 1: preparar los datos y conseguir un token por estudiante.
#
# Necesita Cupo corriendo (pnpm simuladores + pnpm start) en otras dos terminales.
#   1. Vuelve datos/ a la semilla (así la ráfaga se puede repetir).
#   2. Agrega N estudiantes ficticios a datos/usuarios.json (R-1 ... R-N).
#   3. Hace login con cada uno y guarda los tokens en datos/rafaga-tokens.txt
#
# Uso: bash scripts/rafaga-curl/1-tokens.sh
#      RAFAGA_ESTUDIANTES=200 bash scripts/rafaga-curl/1-tokens.sh
set -euo pipefail
cd "$(dirname "$0")/../.."

BASE="${CUPO_URL:-http://localhost:3000/api}"
N="${RAFAGA_ESTUDIANTES:-100}"
TOKENS="datos/rafaga-tokens.txt"

# ¿Está Cupo arriba?
if [ "$(curl -s -o /dev/null -w '%{http_code}' "$BASE/login" -X POST)" = "000" ]; then
  echo "Cupo no responde en $BASE. Levántalo con: pnpm simuladores  y  pnpm start" >&2
  exit 1
fi

# 1. Datos limpios
rm -rf datos
cp -R datos-semilla datos

# 2. La semilla termina en "]": se quita, se agregan los N estudiantes y se vuelve a cerrar
{
  sed '$d' datos-semilla/usuarios.json | sed '$ s/$/,/'
  for i in $(seq 1 "$N"); do
    coma=","; [ "$i" -eq "$N" ] && coma=""
    printf '  { "id": "R-%d", "codigo": "2026-%d", "nombre": "Estudiante %d", "correo": "r%d@estudiantes.cupo.test", "rol": "estudiante", "tipo": "regular", "password": "demo1234" }%s\n' \
      "$i" $((5000 + i)) "$i" "$i" "$coma"
  done
  echo "]"
} > datos/usuarios.json

# 3. Un login por estudiante: cada inscripción necesita SU token
: > "$TOKENS"
for i in $(seq 1 "$N"); do
  respuesta=$(curl -s -X POST "$BASE/login" -H 'content-type: application/json' \
    -d "{\"codigo\":\"2026-$((5000 + i))\",\"password\":\"demo1234\"}")
  token=$(printf '%s' "$respuesta" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
  if [ -z "$token" ]; then
    echo "Falló el login de 2026-$((5000 + i)): $respuesta" >&2
    exit 1
  fi
  echo "$token" >> "$TOKENS"
done

echo "Listo: $N estudiantes creados y $(wc -l < "$TOKENS" | tr -d ' ') tokens en $TOKENS"
echo "Siguiente: bash scripts/rafaga-curl/2-rafaga.sh"
