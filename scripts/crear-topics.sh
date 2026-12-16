#!/bin/sh
# Crea los topics de Kafka de CicloHub: uno por servicio (<servicio>.eventos)
# y su cola de mensajes fallidos (<servicio>.eventos.dlq).
#
# Los productores tienen desactivada la creación automática de topics, así
# que este script se ejecuta antes de arrancar los microservicios. En Docker
# Compose lo lanza el servicio kafka-topics; a mano:
#   docker compose exec kafka sh /scripts/crear-topics.sh
#
# Los nombres tienen que coincidir con TOPICS de libs/contratos.
set -eu

BOOTSTRAP="${KAFKA_BOOTSTRAP:-localhost:19092}"
PARTICIONES="${KAFKA_PARTICIONES:-3}"
FACTOR_REPLICACION="${KAFKA_FACTOR_REPLICACION:-1}"
KAFKA_TOPICS=/opt/kafka/bin/kafka-topics.sh

for servicio in usuarios estaciones-bici prestamos incidencias; do
  for topic in "$servicio.eventos" "$servicio.eventos.dlq"; do
    "$KAFKA_TOPICS" --bootstrap-server "$BOOTSTRAP" --create --if-not-exists \
      --topic "$topic" \
      --partitions "$PARTICIONES" \
      --replication-factor "$FACTOR_REPLICACION"
  done
done

"$KAFKA_TOPICS" --bootstrap-server "$BOOTSTRAP" --list
