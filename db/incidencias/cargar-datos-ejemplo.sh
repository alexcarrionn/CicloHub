#!/bin/sh
# Carga los datos de ejemplo de incidencias. Lo ejecuta el servicio
# datos-incidencias de Docker Compose.
#
# No escribe en KurrentDB ni en MongoDB: publica en Kafka el evento
# AveriaReportada, como hará prestamos. El servicio incidencias lo consume,
# guarda IncidenciaCreada en KurrentDB y el proyector rellena MongoDB. Así las
# dos bases quedan siempre de acuerdo.
#
# Se puede ejecutar varias veces: el id de la incidencia sale del idEvento, que
# es fijo, y una avería repetida no crea otra.
#
# Cada línea de averias-ejemplo.txt es cabecera|clave|mensaje.
set -eu

/opt/kafka/bin/kafka-console-producer.sh \
  --bootstrap-server "${KAFKA_BOOTSTRAP:-localhost:19092}" \
  --topic prestamos.eventos \
  --producer-property acks=all \
  --property parse.headers=true \
  --property parse.key=true \
  --property 'headers.delimiter=|' \
  --property 'key.separator=|' \
  < /datos/averias-ejemplo.txt
echo "Averías de ejemplo publicadas en prestamos.eventos"
