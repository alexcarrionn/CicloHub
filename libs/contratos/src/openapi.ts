import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NombreServicio } from './servicios';

/** Ruta de Swagger UI. La especificación en JSON queda en `/api-json`. */
export const RUTA_OPENAPI = 'api';

/** Nombre del esquema de seguridad del JWT en la especificación. */
export const ESQUEMA_JWT = 'jwt';

const TITULOS: Record<NombreServicio | 'gateway', string> = {
  gateway: 'Pasarela',
  usuarios: 'Usuarios',
  'estaciones-bici': 'Estaciones y bicicletas',
  prestamos: 'Préstamos',
  incidencias: 'Incidencias',
};

/**
 * Publica la documentación OpenAPI de una app: Swagger UI en `/api` y la
 * especificación en `/api-json`. Se llama en el `main.ts` de cada app, antes
 * de `listen()`. Declara el JWT como `Bearer` para que los endpoints
 * protegidos lo indiquen con `@ApiBearerAuth(ESQUEMA_JWT)`.
 */
export function configurarOpenApi(
  app: INestApplication,
  servicio: NombreServicio | 'gateway',
): void {
  const configuracion = new DocumentBuilder()
    .setTitle(`CicloHub: ${TITULOS[servicio]}`)
    .setDescription(
      `API REST del servicio \`${servicio}\` de CicloHub. Desde fuera se ` +
        'entra siempre por la pasarela.',
    )
    .setVersion(process.env.npm_package_version ?? '0.0.1')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      ESQUEMA_JWT,
    )
    .build();
  const documento = SwaggerModule.createDocument(app, configuracion);
  SwaggerModule.setup(RUTA_OPENAPI, app, documento, {
    jsonDocumentUrl: `${RUTA_OPENAPI}-json`,
  });
}
