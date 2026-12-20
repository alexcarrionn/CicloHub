import { NombreServicio } from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { DynamicModule, Module } from '@nestjs/common';
import { Kafka } from 'kafkajs';
import {
  brokersKafka,
  KAFKA_CLIENTE,
  KAFKA_CONECTAR_PRODUCTOR_AL_INICIO,
} from './configuracion';
import { KafkaEventBus } from './kafka-event-bus';

export interface OpcionesKafkaModule {
  /** Por defecto conecta al iniciar; los relays pueden aplazar esta conexión. */
  conectarProductorAlInicio?: boolean;
}

/**
 * Enlaza `EventBusPort` con Kafka. Cada microservicio lo importa una vez en
 * su `AppModule`:
 *
 * ```ts
 * imports: [KafkaModule.forRoot(SERVICIOS.PRESTAMOS)]
 * ```
 *
 * Es global, así que cualquier módulo del servicio puede inyectar
 * `EventBusPort` sin volver a importarlo. El nombre del servicio se usa como
 * `clientId` de Kafka.
 */
@Module({})
export class KafkaModule {
  static forRoot(
    servicio: NombreServicio,
    opciones: OpcionesKafkaModule = {},
  ): DynamicModule {
    return {
      module: KafkaModule,
      global: true,
      providers: [
        {
          provide: KAFKA_CLIENTE,
          useFactory: () =>
            new Kafka({ clientId: servicio, brokers: brokersKafka() }),
        },
        {
          provide: KAFKA_CONECTAR_PRODUCTOR_AL_INICIO,
          useValue: opciones.conectarProductorAlInicio ?? true,
        },
        { provide: EventBusPort, useClass: KafkaEventBus },
      ],
      exports: [EventBusPort],
    };
  }
}
