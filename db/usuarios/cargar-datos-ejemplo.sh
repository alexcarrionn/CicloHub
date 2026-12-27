#!/bin/sh
# Carga los datos de ejemplo de usuarios. Lo ejecuta el servicio datos-usuarios
# de Docker Compose, que le pasa la conexión en las variables PG*.
set -eu

# El mismo mínimo que exige el alta. Sin contraseña no se crea ninguna cuenta.
if [ "${#DATOS_EJEMPLO_CONTRASENA}" -lt 8 ]; then
  echo "Define DATOS_EJEMPLO_CONTRASENA en el fichero .env, con al menos 8 caracteres" >&2
  exit 1
fi

# \getenv lee la contraseña del entorno: así no aparece en la lista de procesos.
psql -v ON_ERROR_STOP=1 --quiet --single-transaction \
  -c '\getenv contrasena DATOS_EJEMPLO_CONTRASENA' \
  -f /datos/datos-ejemplo.sql
echo "Datos de ejemplo de usuarios cargados"
