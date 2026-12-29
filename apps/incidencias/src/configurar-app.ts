import type { INestApplication } from '@nestjs/common';
import { crearValidationPipe } from '@app/contratos';

/**
 * Configuración HTTP del servicio. La usan `main.ts` y las pruebas de API, que
 * no ejecutan `main.ts`, para que las dos se comporten igual.
 */
export function configurarApp(app: INestApplication): void {
  app.useGlobalPipes(crearValidationPipe());
}
