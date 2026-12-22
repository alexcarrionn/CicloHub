import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { configurarOpenApi, puertoServicio, SERVICIOS } from '@app/contratos';
import { configurarApp } from './configurar-app';
import { OutboxRelayModule } from './outbox/outbox-relay.module';
import { UsuariosModule } from './usuarios.module';

/**
 * El servicio escucha HTTP solo dentro de la red interna: desde fuera se entra
 * siempre por la pasarela. Los eventos entre servicios van por Kafka.
 */
async function bootstrap() {
  // La misma imagen, con OUTBOX_RELAY=true, arranca solo el relay del Outbox.
  if (process.env.OUTBOX_RELAY === 'true') {
    const relay = await NestFactory.createApplicationContext(OutboxRelayModule);
    relay.enableShutdownHooks();
    return;
  }

  const app = await NestFactory.create(UsuariosModule);
  app.enableShutdownHooks();
  configurarApp(app);
  configurarOpenApi(app, SERVICIOS.USUARIOS);
  await app.listen(puertoServicio(SERVICIOS.USUARIOS));
}
// Si no arranca, se registra el error y el proceso termina con código de
// error para que el orquestador lo reinicie.
bootstrap().catch((error: unknown) => {
  new Logger('Arranque').error(
    'No se ha podido arrancar el microservicio de usuarios',
    error,
  );
  process.exitCode = 1;
});
