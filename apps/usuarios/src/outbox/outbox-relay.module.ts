import { SERVICIOS } from '@app/contratos';
import { KafkaModule } from '@app/kafka';
import {
  MensajeOutboxEntity,
  PersistenciaModule,
  PublicadorOutbox,
} from '@app/persistencia';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MIGRACIONES } from '../persistencia/migraciones';

/**
 * Proceso aparte del servidor HTTP que publica en Kafka los eventos del
 * Outbox de usuarios (`GestorAutorizado`, E3-85). Es el mismo relay que el de
 * estaciones-bici, contra la tabla `outbox` de la base de usuarios.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: `.${process.env.NODE_ENV ?? 'development'}.env`,
      isGlobal: true,
    }),
    PersistenciaModule.forRoot(MIGRACIONES),
    // Conecta al publicar: así arranca aunque Kafka no esté y reintenta.
    KafkaModule.forRoot(SERVICIOS.USUARIOS, {
      conectarProductorAlInicio: false,
    }),
    TypeOrmModule.forFeature([MensajeOutboxEntity]),
  ],
  providers: [PublicadorOutbox],
})
export class OutboxRelayModule {}
