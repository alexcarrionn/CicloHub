#!/bin/sh
# Deja en marcha una versión de CicloHub. Se ejecuta dentro de la instancia de
# AWS, como root y con el repositorio ya en el commit que se instala. Lo lanza
# scripts/desplegar-version.sh con Systems Manager.
#
# Uso: sh scripts/instalar-version.sh ETIQUETA_DE_LAS_IMAGENES
set -eu

ETIQUETA="${1:?Indica la etiqueta de las imágenes}"
cd "$(dirname "$0")/.."

# Primero se descarga todo: si falla, lo que hay sigue funcionando
export IMAGEN_ETIQUETA="$ETIQUETA"
docker compose pull --quiet

# La etiqueta se guarda en el .env para que docker compose sirva también a mano
sed -i '/^IMAGEN_ETIQUETA=/d' .env
echo "IMAGEN_ETIQUETA=$ETIQUETA" >> .env

# Compose solo recrea los contenedores que cambian. Los volúmenes se conservan
docker compose up --detach --no-build --remove-orphans --quiet-pull
# Sin esto, las imágenes antiguas llenarían el disco
docker image prune --all --force > /dev/null
docker compose ps --format '{{.Service}}: {{.Image}} ({{.Status}})'
