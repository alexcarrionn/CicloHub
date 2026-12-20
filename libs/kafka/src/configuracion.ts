/** Token de inyección del cliente `Kafka` de kafkajs. */
export const KAFKA_CLIENTE = Symbol('KAFKA_CLIENTE');

/** Permite al relay aplazar la conexión hasta que publique su primer mensaje. */
export const KAFKA_CONECTAR_PRODUCTOR_AL_INICIO = Symbol(
  'KAFKA_CONECTAR_PRODUCTOR_AL_INICIO',
);

/**
 * Veces que se intenta procesar un mensaje antes de mandarlo al topic de
 * mensajes fallidos. Sin este tope, un mensaje que siempre falla bloquearía
 * su partición.
 */
export const INTENTOS_MAXIMOS = 3;

/** Broker por defecto en desarrollo, fuera de Docker. */
export const BROKER_LOCAL = 'localhost:9092';

/**
 * Brokers de Kafka a partir de `KAFKA_BROKERS`, una lista separada por comas
 * (`kafka-1:9092,kafka-2:9092`). Si no está, el broker local.
 */
export function brokersKafka(
  entorno: NodeJS.ProcessEnv = process.env,
): string[] {
  const brokers = (entorno.KAFKA_BROKERS ?? '')
    .split(',')
    .map((broker) => broker.trim())
    .filter((broker) => broker.length > 0);
  return brokers.length > 0 ? brokers : [BROKER_LOCAL];
}
