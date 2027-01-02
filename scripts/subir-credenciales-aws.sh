#!/bin/sh
# Copia a GitHub las credenciales de la sesión del laboratorio de AWS Academy,
# que caducan al cerrarla. Hay que repetirlo cada vez que se inicia:
#   sh scripts/subir-credenciales-aws.sh [PERFIL]
#
# Las lee de ~/.aws/credentials, donde se pega lo que sale en AWS Details.
set -eu

PERFIL="${1:-default}"

# Antes de subirlas se comprueba que valen
aws ec2 describe-vpcs --profile "$PERFIL" --region us-east-1 >/dev/null

for clave in aws_access_key_id aws_secret_access_key aws_session_token; do
  valor=$(aws configure get "$clave" --profile "$PERFIL" | tr -d '\r')
  nombre=$(echo "$clave" | tr '[:lower:]' '[:upper:]')
  printf %s "$valor" | gh secret set "$nombre"
done
