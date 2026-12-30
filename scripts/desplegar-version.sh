#!/bin/sh
# Instala una versión de CicloHub en la instancia de AWS con Systems Manager y
# comprueba que responde. Lo usan los workflows y sirve igual en local:
#   sh scripts/desplegar-version.sh COMMIT [ETIQUETA_DE_LAS_IMAGENES]
#
# Por defecto se usan las imágenes de ese commit. Una rama no tiene imágenes
# propias: para probarla, usa la etiqueta latest.
set -eu

COMMIT="${1:?Indica el commit completo}"
ETIQUETA="${2:-sha-$(printf %.7s "$COMMIT")}"
export AWS_REGION="us-east-1"

# Los dos valores acaban en una orden que se ejecuta como root en la instancia
echo "$COMMIT" | grep -Eq '^[0-9a-f]{40}$' || { echo "El commit tiene que ser el SHA completo" >&2; exit 1; }
echo "$ETIQUETA" | grep -Eq '^[A-Za-z0-9._-]+$' || { echo "Etiqueta no válida" >&2; exit 1; }

DATOS=$(aws ec2 describe-instances \
  --filters Name=tag:Name,Values=ciclohub Name=instance-state-name,Values=pending,running \
  --query 'Reservations[].Instances[].[InstanceId,PublicIpAddress]' --output text)
if [ -z "$DATOS" ]; then
  echo "No hay ninguna instancia de CicloHub en marcha: no se actualiza nada."
  exit 0
fi
INSTANCIA=$(echo "$DATOS" | awk '{ print $1 }')
URL="http://$(echo "$DATOS" | awk '{ print $2 }')"

echo "Esperando a que la instancia responda a Systems Manager"
intento=0
until [ "$(aws ssm describe-instance-information \
  --filters "Key=InstanceIds,Values=$INSTANCIA" \
  --query 'InstanceInformationList[0].PingStatus' --output text)" = "Online" ]; do
  intento=$((intento + 1))
  [ "$intento" -lt 40 ] || { echo "La instancia no responde" >&2; exit 1; }
  sleep 10
done

echo "Instalando $COMMIT con las imágenes $ETIQUETA"
# En una instancia recién creada hay que esperar a que cloud-init termine
ORDEN=$(aws ssm send-command \
  --instance-ids "$INSTANCIA" \
  --document-name AWS-RunShellScript \
  --comment "CicloHub $ETIQUETA" \
  --parameters "commands=[\"set -e\",\"export HOME=/root\",\"cloud-init status --wait > /dev/null || true\",\"cd /opt/ciclohub\",\"test -f .env\",\"git fetch --quiet origin $COMMIT\",\"git checkout --quiet $COMMIT\",\"sh scripts/instalar-version.sh $ETIQUETA\"],executionTimeout=[\"1200\"]" \
  --query Command.CommandId --output text)

ESTADO="Pending"
while :; do
  sleep 10
  # Los primeros segundos la orden puede no aparecer todavía
  ESTADO=$(aws ssm get-command-invocation --command-id "$ORDEN" \
    --instance-id "$INSTANCIA" --query Status --output text 2>/dev/null || echo Pending)
  case "$ESTADO" in
    Pending | InProgress | Delayed) ;;
    *) break ;;
  esac
done

aws ssm get-command-invocation --command-id "$ORDEN" --instance-id "$INSTANCIA" \
  --query '[StandardOutputContent,StandardErrorContent]' --output text
if [ "$ESTADO" != "Success" ]; then
  echo "La instalación ha fallado ($ESTADO)" >&2
  exit 1
fi

echo "Esperando a que respondan los cuatro microservicios"
intento=0
until curl -sf -m 10 -o /dev/null "$URL/salud/servicios"; do
  intento=$((intento + 1))
  [ "$intento" -lt 30 ] || { echo "CicloHub no responde en $URL" >&2; exit 1; }
  sleep 10
done
sh "$(dirname "$0")/comprobar-api.sh" "$URL"

if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  {
    echo "### CicloHub desplegado"
    echo "- Pasarela: $URL"
    echo "- Documentación de la API: $URL/api"
    echo "- Versión: \`$ETIQUETA\`"
  } >> "$GITHUB_STEP_SUMMARY"
fi
