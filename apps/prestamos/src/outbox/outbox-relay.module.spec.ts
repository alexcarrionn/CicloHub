import { MODULE_METADATA } from '@nestjs/common/constants';
import { PublicadorOutbox } from '@app/persistencia';
import { OutboxRelayModule } from './outbox-relay.module';

describe('OutboxRelayModule de prestamos', () => {
  it('registra el publicador en el proceso independiente', () => {
    const proveedores = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OutboxRelayModule,
    ) as unknown[];

    expect(proveedores).toContain(PublicadorOutbox);
  });
});
