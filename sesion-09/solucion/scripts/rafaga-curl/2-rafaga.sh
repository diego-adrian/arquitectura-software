#!/usr/bin/env bash
# RÁFAGA CON CURL · Paso 2: todas las inscripciones a SIS-111-A al mismo tiempo.
#
# Lanza un curl en segundo plano por cada token (&) y espera a todos (wait).
# Después cuenta las respuestas y le pregunta a la Dirección cuántos quedaron inscritos.
#
# Uso: bash scripts/rafaga-curl/2-rafaga.sh      (antes: 1-tokens.sh)
set -euo pipefail
cd "$(dirname "$0")/../.."

BASE="${CUPO_URL:-http://localhost:3000/api}"
PARALELO="SIS-111-A"
TOKENS="datos/rafaga-tokens.txt"
RESULTADOS="datos/rafaga-resultados.txt"

if [ ! -s "$TOKENS" ]; then
  echo "No hay tokens. Corre primero: bash scripts/rafaga-curl/1-tokens.sh" >&2
  exit 1
fi

# ¡La ráfaga! Cada curl escribe una línea: "<código HTTP> <segundos>"
: > "$RESULTADOS"
inicio=$(date +%s)
while read -r token; do
  curl -s -o /dev/null -w '%{http_code} %{time_total}\n' \
    -X POST "$BASE/inscripciones" \
    -H 'content-type: application/json' \
    -H "authorization: Bearer $token" \
    -d "{\"paralelos\":[\"$PARALELO\"]}" >> "$RESULTADOS" &
done < "$TOKENS"
wait
total=$(( $(date +%s) - inicio ))

# Conteo de respuestas
enviadas=$(wc -l < "$RESULTADOS" | tr -d ' ')
aceptadas=$(grep -c '^201 ' "$RESULTADOS" || true)
rechazadas=$(grep -c '^409 ' "$RESULTADOS" || true)
otras=$(( enviadas - aceptadas - rechazadas ))

# Tiempos de respuesta (p50 y p95, en ms)
tiempos=$(awk '{ printf "%d\n", $2 * 1000 }' "$RESULTADOS" | sort -n)
p50=$(echo "$tiempos" | awk -v n="$enviadas" 'NR == int(0.50 * (n - 1)) + 1')
p95=$(echo "$tiempos" | awk -v n="$enviadas" 'NR == int(0.95 * (n - 1)) + 1')

# ¿Cuántos quedaron inscritos? Lo pregunta la Dirección
token_dir=$(curl -s -X POST "$BASE/login" -H 'content-type: application/json' \
  -d '{"codigo":"DIR-SIS","password":"demo1234"}' | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
paralelo=$(curl -s "$BASE/reportes/ocupacion" -H "authorization: Bearer $token_dir" \
  | grep -o "{\"id\":\"$PARALELO\"[^}]*")
cupo=$(printf '%s' "$paralelo" | sed -n 's/.*"cupo":\([0-9]*\).*/\1/p')
inscritos=$(printf '%s' "$paralelo" | sed -n 's/.*"inscritos":\([0-9]*\).*/\1/p')
sobrecupo=$(( inscritos > cupo ? inscritos - cupo : 0 ))

echo "Ráfaga: $enviadas estudiantes al mismo tiempo por $cupo cupos de $PARALELO"
echo "  aceptadas (201):            $aceptadas"
echo "  rechazadas por cupo (409):  $rechazadas"
echo "  otras respuestas:           $otras"
echo "  inscritos al final:         $inscritos"
echo "  SOBRECUPO:                  $sobrecupo"
echo "  tiempo p50 / p95:           ${p50} ms / ${p95} ms"
echo "  duración total:             ~${total} s"
if [ "$otras" -gt 0 ]; then
  echo "  códigos distintos de 201/409:"
  grep -v -e '^201 ' -e '^409 ' "$RESULTADOS" | cut -d' ' -f1 | sort | uniq -c | sed 's/^/    /'
fi
echo
echo "Para repetirla: 1-tokens.sh y 2-rafaga.sh. Para limpiar: bash scripts/rafaga-curl/3-reiniciar.sh"
