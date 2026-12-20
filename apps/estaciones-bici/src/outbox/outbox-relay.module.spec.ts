import { MODULE_METADATA } from '@nestjs/common/constants';
import { PublicadorOutbox } from './publicador-outbox';
import { OutboxRelayModule } from './outbox-relay.module';

describe('OutboxRelayModule', () => {
  it('registra el publicador como provider del proceso independiente', () => {
    const proveedores = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      OutboxRelayModule,
    ) as unknown[];

    expect(proveedores).toContain(PublicadorOutbox);
  });
});
