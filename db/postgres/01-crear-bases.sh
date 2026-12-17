#!/bin/sh
# Crea una base de datos y un usuario por microservicio en el mismo
# PostgreSQL. Cada usuario solo puede conectarse a su base: así ningún
# servicio lee la base de datos de otro.
#
# La imagen de postgres ejecuta los scripts de /docker-entrypoint-initdb.d
# solo la primera vez, con el volumen vacío. Para volver a lanzarlo:
#   docker compose down -v
set -eu

crear_base() {
  nombre="$1"
  contrasena="$2"
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<SQL
CREATE USER $nombre WITH PASSWORD '$contrasena';
CREATE DATABASE $nombre OWNER $nombre;
REVOKE ALL ON DATABASE $nombre FROM PUBLIC;
SQL
}

crear_base usuarios "$POSTGRES_USUARIOS_PASSWORD"
crear_base estaciones_bici "$POSTGRES_ESTACIONES_BICI_PASSWORD"
crear_base prestamos "$POSTGRES_PRESTAMOS_PASSWORD"
