import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { configurarOpenApi, PUERTO_GATEWAY } from '@app/contratos';
import { GatewayModule } from './gateway.module';
import { configurarSeguridadHttp } from './seguridad/seguridad-http';

async function bootstrap() {
  // Sin leer el cuerpo: si Nest lo consume, al proxy no le queda nada que enviar.
  const app = await NestFactory.create(GatewayModule, { bodyParser: false });
  app.enableShutdownHooks();
  configurarSeguridadHttp(app);
  configurarOpenApi(app, 'gateway');
  await app.listen(process.env.PORT ?? PUERTO_GATEWAY);
}
// En el nivel superior de un módulo CommonJS no se puede usar `await`, así
// que el fallo de arranque se gestiona aquí: se registra y el proceso
// termina con código de error para que el orquestador lo reinicie.
bootstrap().catch((error: unknown) => {
  new Logger('Arranque').error('No se ha podido arrancar la pasarela', error);
  process.exitCode = 1;
});
