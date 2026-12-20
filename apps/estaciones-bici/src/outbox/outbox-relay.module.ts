import { SERVICIOS } from '@app/contratos';
import { KafkaModule } from '@app/kafka';
import { MensajeOutboxEntity, PersistenciaModule } from '@app/persistencia';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PublicadorOutbox } from './publicador-outbox';
import { MIGRACIONES } from '../persistencia/migraciones';

/** Contexto Nest autónomo para ejecutar el relay fuera del servidor HTTP. */
@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: `.${process.env.NODE_ENV ?? 'development'}.env`,
      isGlobal: true,
    }),
    PersistenciaModule.forRoot(MIGRACIONES),
    KafkaModule.forRoot(SERVICIOS.ESTACIONES_BICI, {
      conectarProductorAlInicio: false,
    }),
    TypeOrmModule.forFeature([MensajeOutboxEntity]),
  ],
  providers: [PublicadorOutbox],
})
export class OutboxRelayModule {}
