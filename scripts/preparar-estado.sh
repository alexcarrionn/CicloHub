#!/bin/sh
# Deja Terraform listo para usar el estado guardado en S3. El bucket se crea la
# primera vez: no lo gestiona Terraform porque guarda su propio estado. Lo usan
# los workflows y sirve igual en local:
#   sh scripts/preparar-estado.sh
set -eu

export AWS_REGION="us-east-1"
CUENTA=$(aws sts get-caller-identity --query Account --output text)
BUCKET="ciclohub-tfstate-$CUENTA"

# Un 404 es que no existe. Con cualquier otro error se para.
if ! ERROR=$(aws s3api head-bucket --bucket "$BUCKET" 2>&1 >/dev/null); then
  case "$ERROR" in
    *404*) ;;
    *)
      echo "$ERROR" >&2
      exit 1
      ;;
  esac
  echo "Creando el bucket del estado"
  aws s3api create-bucket --bucket "$BUCKET" >/dev/null
fi
# Con versiones se puede recuperar un estado anterior
aws s3api put-bucket-versioning --bucket "$BUCKET" \
  --versioning-configuration Status=Enabled

terraform -chdir="$(dirname "$0")/../infra" init -input=false -reconfigure \
  -backend-config="bucket=$BUCKET"
