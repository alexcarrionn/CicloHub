#!/bin/sh
# Prepara una cuenta de AWS nueva para CicloHub. Se ejecuta una sola vez, en
# local y con un usuario administrador:
#   sh scripts/preparar-cuenta-aws.sh
#
# Crea el bucket con el estado de Terraform, y los roles y el usuario del
# profesor de infra/cuenta. El bucket no lo gestiona Terraform porque guarda su propio
# estado. Se puede repetir: solo cambia lo que falte.
set -eu

REGION="us-east-1"
CUENTA=$(aws sts get-caller-identity --query Account --output text)
BUCKET="ciclohub-tfstate-$CUENTA"
RAIZ="$(dirname "$0")/.."

# Un 404 es que no existe. Con cualquier otro error se para.
if ! ERROR=$(aws s3api head-bucket --bucket "$BUCKET" 2>&1 >/dev/null); then
  case "$ERROR" in
    *404*) ;;
    *)
      echo "$ERROR" >&2
      exit 1
      ;;
  esac
  echo "Creando el bucket $BUCKET"
  aws s3api create-bucket --bucket "$BUCKET" --region "$REGION" >/dev/null
fi
# Con versiones se puede recuperar un estado anterior
aws s3api put-bucket-versioning --bucket "$BUCKET" \
  --versioning-configuration Status=Enabled

terraform -chdir="$RAIZ/infra/cuenta" init -input=false -reconfigure \
  -backend-config="bucket=$BUCKET"
terraform -chdir="$RAIZ/infra/cuenta" apply

echo
echo "Falta decirle a GitHub qué cuenta usar:"
echo "  gh variable set AWS_CUENTA --body $CUENTA"
