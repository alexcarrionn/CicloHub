#!/bin/sh
# Prueba de humo contra una instancia en marcha de la pasarela (local o en
# contenedor). Comprueba que los endpoints responden lo esperado.
#
# GET /salud/servicios no se comprueba aquí porque necesita los cuatro
# microservicios en marcha (en la CI la pasarela arranca sola).
#
# Uso: sh scripts/comprobar-api.sh [URL_BASE]   (por defecto http://localhost:3000)
# Necesita curl.

BASE_URL="${1:-http://localhost:3000}"
fallos=0

ok() { echo "  ✔ $1"; }
ko() { echo "  ✘ $1"; fallos=$((fallos + 1)); }

# Hace una petición y deja el cuerpo en $body y el código HTTP en $status.
peticion() {
  metodo="$1"
  ruta="$2"
  datos="$3"
  if [ -n "$datos" ]; then
    respuesta=$(curl -s -w '\n%{http_code}' -X "$metodo" "$BASE_URL$ruta" \
      -H "Content-Type: application/json" -d "$datos")
  else
    respuesta=$(curl -s -w '\n%{http_code}' -X "$metodo" "$BASE_URL$ruta")
  fi
  status=$(printf '%s\n' "$respuesta" | tail -n 1)
  body=$(printf '%s\n' "$respuesta" | sed '$d')
}

# Comprueba el código HTTP y, si se indica, el cuerpo exacto de la respuesta.
comprobar() {
  descripcion="$1"
  esperado="$2"
  cuerpo="$3"
  if [ "$status" != "$esperado" ]; then
    ko "$descripcion (HTTP $status, se esperaba $esperado): $body"
  elif [ -n "$cuerpo" ] && [ "$body" != "$cuerpo" ]; then
    ko "$descripcion (respuesta inesperada): $body"
  else
    ok "$descripcion"
  fi
}

echo "Prueba de humo contra $BASE_URL"

# Añade aquí una comprobación por cada endpoint nuevo.
peticion GET /salud
comprobar "GET /salud responde 200" 200 '{"servicio":"gateway","estado":"ok"}'

peticion GET /api-json
comprobar "GET /api-json publica la especificación OpenAPI" 200

peticion GET /no-existe
comprobar "una ruta desconocida devuelve 404" 404

peticion GET /api/v1/sesiones
comprobar "una ruta protegida sin token devuelve 401" 401 '{"codigo":"NO_AUTENTICADO","mensaje":"Falta el token de acceso o no es válido"}'

# Solo el 401 en estas dos: en la CI no está estaciones-bici, que es quien da
# el alta.
peticion POST /api/v1/estaciones '{}'
comprobar "dar de alta una estación sin token devuelve 401" 401 '{"codigo":"NO_AUTENTICADO","mensaje":"Falta el token de acceso o no es válido"}'

# Editar y dar de baja una estación (E3-109): también piden token
peticion PATCH /api/v1/estaciones/0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c '{"nombre":"Calle Mayor, 2"}'
comprobar "editar una estación sin token devuelve 401" 401 '{"codigo":"NO_AUTENTICADO","mensaje":"Falta el token de acceso o no es válido"}'

peticion DELETE /api/v1/estaciones/0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c
comprobar "dar de baja una estación sin token devuelve 401" 401 '{"codigo":"NO_AUTENTICADO","mensaje":"Falta el token de acceso o no es válido"}'

peticion POST /api/v1/bicicletas '{}'
comprobar "dar de alta una bicicleta sin token devuelve 401" 401 '{"codigo":"NO_AUTENTICADO","mensaje":"Falta el token de acceso o no es válido"}'

# Es pública: no puede pedir token. En la CI no está usuarios y la pasarela
# responde 502; con usuarios en marcha, un cuerpo vacío da 400.
peticion POST /api/v1/solicitudes-alta '{}'
if [ "$status" = "401" ]; then
  ko "la solicitud de alta de un gestor no pide token (HTTP 401): $body"
else
  ok "la solicitud de alta de un gestor no pide token"
fi

if [ "$fallos" -gt 0 ]; then
  echo "Han fallado $fallos comprobaciones."
  exit 1
fi
echo "Todas las comprobaciones han pasado."
