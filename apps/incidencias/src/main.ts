import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { configurarOpenApi, puertoServicio, SERVICIOS } from '@app/contratos';
import { configurarApp } from './configurar-app';
import { IncidenciasModule } from './incidencias.module';

/**
 * El servicio escucha HTTP solo dentro de la red interna: desde fuera se entra
 * siempre por la pasarela. Los eventos entre servicios irán por Kafka.
 */
async function bootstrap() {
  const app = await NestFactory.create(IncidenciasModule);
  app.enableShutdownHooks();
  configurarApp(app);
  configurarOpenApi(app, SERVICIOS.INCIDENCIAS);
  await app.listen(puertoServicio(SERVICIOS.INCIDENCIAS));
}
// Si no arranca, se registra el error y el proceso termina con código de
// error para que el orquestador lo reinicie.
bootstrap().catch((error: unknown) => {
  new Logger('Arranque').error(
    'No se ha podido arrancar el microservicio de incidencias',
    error,
  );
  process.exitCode = 1;
});
