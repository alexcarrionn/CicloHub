import { Global, Inject, Module, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { KurrentDBClient } from '@kurrent/kurrentdb-client';

/**
 * Conexión con KurrentDB, el almacén de eventos de incidencias. La URL sale
 * de `KURRENTDB_URL` (en local, `kurrentdb://localhost:2113?tls=false`).
 *
 * Es global: cualquier módulo del servicio puede inyectar `KurrentDBClient`.
 * Al parar el servicio se cierra la conexión.
 */
@Global()
@Module({
  providers: [
    {
      provide: KurrentDBClient,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        KurrentDBClient.connectionString(
          config.getOrThrow<string>('KURRENTDB_URL'),
        ),
    },
  ],
  exports: [KurrentDBClient],
})
export class KurrentDbModule implements OnModuleDestroy {
  constructor(
    @Inject(KurrentDBClient) private readonly cliente: KurrentDBClient,
  ) {}

  onModuleDestroy(): Promise<void> {
    return this.cliente.dispose();
  }
}
