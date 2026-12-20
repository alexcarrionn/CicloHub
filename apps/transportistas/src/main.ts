import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configurarAplicacion } from './configurar-aplicacion';

async function iniciarAplicacion(): Promise<void> {
  const aplicacion =
    await NestFactory.create<NestExpressApplication>(AppModule);
  configurarAplicacion(aplicacion);
  aplicacion.enableShutdownHooks();
  await aplicacion.listen(
    process.env.PORT ?? 3005,
    process.env.HOST ?? '127.0.0.1',
  );
}

iniciarAplicacion().catch((error: unknown) => {
  const detalle = error instanceof Error ? error.stack : String(error);
  new Logger('Arranque').error(
    'No se pudo iniciar la app de transportistas',
    detalle,
  );
  process.exitCode = 1;
});
