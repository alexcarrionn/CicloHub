import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { configurarOpenApi, puertoServicio, SERVICIOS } from '@app/contratos';
import { configurarApp } from './configurar-app';
import { PrestamosModule } from './prestamos.module';
import { OutboxRelayModule } from './outbox/outbox-relay.module';

/**
 * El servicio escucha HTTP solo dentro de la red interna: desde fuera se entra
 * siempre por la pasarela. Los eventos entre servicios irán por Kafka.
 */
async function bootstrap() {
  if (process.env.OUTBOX_RELAY === 'true') {
    const app = await NestFactory.createApplicationContext(OutboxRelayModule);
    app.enableShutdownHooks();
    return;
  }

  const app = await NestFactory.create(PrestamosModule);
  app.enableShutdownHooks();
  configurarApp(app);
  configurarOpenApi(app, SERVICIOS.PRESTAMOS);
  await app.listen(puertoServicio(SERVICIOS.PRESTAMOS));
}
// Si no arranca, se registra el error y el proceso termina con código de
// error para que el orquestador lo reinicie.
bootstrap().catch((error: unknown) => {
  new Logger('Arranque').error(
    'No se ha podido arrancar el microservicio de préstamos',
    error,
  );
  process.exitCode = 1;
});
