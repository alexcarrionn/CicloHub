#!/bin/sh
# Crea las bases de datos de pruebas, una por microservicio con PostgreSQL.
# Las pruebas de API vacían sus tablas antes de cada caso, por eso solo se
# conectan a bases que terminan en _test.
#
# Lo ejecuta el contenedor postgres-pruebas al arrancar por primera vez y la
# CI sobre su PostgreSQL (con PGHOST, PGPORT y PGPASSWORD).
set -e

for base in usuarios_test estaciones_bici_test prestamos_test; do
  psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname postgres \
    -c "CREATE DATABASE $base"
done
