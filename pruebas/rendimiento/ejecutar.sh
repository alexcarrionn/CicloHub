#!/bin/sh
# Ejecuta un escenario del plan de rendimiento en línea de comandos y genera
# el informe HTML de JMeter (con el APDEX) en resultados/<escenario>/informe.
#
# Uso: sh pruebas/rendimiento/ejecutar.sh normal|pico|estres [URL_BASE]
#   (URL_BASE por defecto http://localhost:3000)
#
# Necesita JMeter 5.6 en el PATH (o en la variable JMETER) y la API en marcha
# con los datos de ejemplo: docker compose --profile ejemplo up --build
# Lee del .env de la raíz JWT_SECRET (para firmar los tokens de los usuarios
# virtuales) y DATOS_EJEMPLO_CONTRASENA (para iniciar sesión como gestor).
set -eu

ESCENARIO="${1:-}"
URL_BASE="${2:-http://localhost:3000}"
DIR_PLAN="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$DIR_PLAN/../.." && pwd)"
JMETER="${JMETER:-jmeter}"

if [ ! -f "$DIR_PLAN/escenarios/$ESCENARIO.properties" ]; then
  echo "Uso: sh $0 normal|pico|estres [URL_BASE]" >&2
  exit 1
fi

# Solo las dos variables que hacen falta, sin cargar el resto del .env.
if [ -z "${JWT_SECRET:-}" ] || [ -z "${DATOS_EJEMPLO_CONTRASENA:-}" ]; then
  if [ ! -f "$RAIZ/.env" ]; then
    echo "Falta el .env en la raíz: cp .env.example .env" >&2
    exit 1
  fi
  JWT_SECRET="${JWT_SECRET:-$(sed -n 's/^JWT_SECRET=//p' "$RAIZ/.env")}"
  DATOS_EJEMPLO_CONTRASENA="${DATOS_EJEMPLO_CONTRASENA:-$(sed -n 's/^DATOS_EJEMPLO_CONTRASENA=//p' "$RAIZ/.env")}"
fi
if [ -z "$JWT_SECRET" ] || [ -z "$DATOS_EJEMPLO_CONTRASENA" ]; then
  echo "Define JWT_SECRET y DATOS_EJEMPLO_CONTRASENA en el .env" >&2
  exit 1
fi
# JMeter las lee del entorno: así no aparecen en la línea de comandos.
export JWT_SECRET DATOS_EJEMPLO_CONTRASENA

# El plan va siempre por HTTP (protocolo fijo en ciclohub.jmx).
case "$URL_BASE" in
  http://*) ;;
  *)
    echo "La URL base tiene que empezar por http:// (el plan no usa HTTPS)" >&2
    exit 1
    ;;
esac

# host y puerto de la URL base (http://maquina:puerto)
HOST="$(echo "$URL_BASE" | sed -E 's#^http://##; s#[:/].*$##')"
PUERTO="$(echo "$URL_BASE" | sed -nE 's#^http://[^:/]+:([0-9]+).*$#\1#p')"
PUERTO="${PUERTO:-80}"

SALIDA="$DIR_PLAN/resultados/$ESCENARIO"
rm -rf "$SALIDA"
mkdir -p "$SALIDA"

"$JMETER" -n \
  -t "$DIR_PLAN/ciclohub.jmx" \
  -q "$DIR_PLAN/escenarios/$ESCENARIO.properties" \
  -q "$DIR_PLAN/rendimiento.properties" \
  -Jhost="$HOST" -Jpuerto="$PUERTO" -Jdir_plan="$DIR_PLAN" \
  -l "$SALIDA/resultados.csv" \
  -j "$SALIDA/jmeter.log" \
  -e -o "$SALIDA/informe"

echo "Informe HTML: $SALIDA/informe/index.html"
