import type { INestApplication } from '@nestjs/common';
import { crearValidationPipe } from '@app/contratos';

/** Configuración HTTP compartida por el arranque y las pruebas backend. */
export function configurarApp(app: INestApplication): void {
  app.useGlobalPipes(crearValidationPipe());
}
