/**
 * @app/kafka: adaptador de `EventBusPort` (de @app/shared) sobre Apache Kafka
 * con kafkajs, y el módulo de Nest que lo enlaza en cada microservicio.
 */
export * from './configuracion';
export * from './kafka-event-bus';
export * from './kafka.module';
