import { MODULE_METADATA } from '@nestjs/common/constants';
import { PublicadorOutbox } from '@app/persistencia';
import { OutboxRelayModule } from './outbox-relay.module';

describe('OutboxRelayModule de usuarios', () => {
  // Sin compilar el módulo: abriría la conexión a PostgreSQL y a Kafka.
  it('registra el publicador como provider del proceso independiente', () => {
    const proveedores = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OutboxRelayModule,
    ) as unknown[];

    expect(proveedores).toContain(PublicadorOutbox);
  });
});
