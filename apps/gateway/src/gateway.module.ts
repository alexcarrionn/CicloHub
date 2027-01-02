import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { secretoToken, VARIABLE_SECRETO_TOKEN } from '@app/contratos';
import { CacheEstaciones } from './cache/cache-estaciones';
import { ClienteRedis } from './cache/cliente-redis';
import { ClienteRedisPort } from './cache/cliente-redis.port';
import { EstacionesCacheMiddleware } from './proxy/estaciones-cache.middleware';
import { EstacionesProxyMiddleware } from './proxy/estaciones-proxy.middleware';
import { IncidenciasProxyMiddleware } from './proxy/incidencias-proxy.middleware';
import { PrestamosProxyMiddleware } from './proxy/prestamos-proxy.middleware';
import { UsuariosProxyMiddleware } from './proxy/usuarios-proxy.middleware';
import { SaludController } from './salud/salud.controller';
import { JwtMiddleware } from './seguridad/jwt.middleware';
import { LimiteActivacionCuentasMiddleware } from './seguridad/limite-activacion-cuentas.middleware';
import { LimiteInicioSesionMiddleware } from './seguridad/limite-inicio-sesion.middleware';
import { LimiteSolicitudesAltaMiddleware } from './seguridad/limite-solicitudes-alta.middleware';

/**
 * Pasarela de API: la única app que se publica hacia fuera. Hace de proxy
 * inverso por HTTP hacia cada microservicio (E3-138) y comprueba el JWT antes
 * de reenviar. Los eventos entre servicios no pasan por aquí: van por Kafka.
 */
@Module({
  imports: [
    // Las variables del entorno tienen prioridad sobre las del fichero.
    ConfigModule.forRoot({
      envFilePath: `.${process.env.NODE_ENV ?? 'development'}.env`,
      isGlobal: true,
    }),
    // Si falta el secreto o es corto, la pasarela no arranca.
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: secretoToken({
          [VARIABLE_SECRETO_TOKEN]: config.get<string>(VARIABLE_SECRETO_TOKEN),
        }),
      }),
    }),
  ],
  controllers: [SaludController],
  providers: [
    CacheEstaciones,
    { provide: ClienteRedisPort, useClass: ClienteRedis },
  ],
})
export class GatewayModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Se registra antes que los proxies: todo /api/v1 exige token, salvo las
    // rutas públicas de `exclude`. Un recurso nuevo queda protegido solo.
    consumer
      .apply(JwtMiddleware)
      .exclude(
        { path: 'api/v1/sesiones', method: RequestMethod.POST },
        // Quien pide el alta como gestor todavía no tiene cuenta (E3-19). Solo
        // esa ruta exacta: la revisión del admin (E3-85) sí pide token.
        { path: 'api/v1/solicitudes-alta', method: RequestMethod.POST },
        // Quien activa su cuenta con el código todavía no tiene token (E3-24).
        { path: 'api/v1/cuentas', method: RequestMethod.POST },
      )
      .forRoutes({ path: 'api/v1/*ruta', method: RequestMethod.ALL });

    consumer
      .apply(LimiteInicioSesionMiddleware)
      .forRoutes({ path: 'api/v1/sesiones', method: RequestMethod.POST });

    consumer.apply(LimiteSolicitudesAltaMiddleware).forRoutes({
      path: 'api/v1/solicitudes-alta',
      method: RequestMethod.POST,
    });

    consumer.apply(LimiteActivacionCuentasMiddleware).forRoutes({
      path: 'api/v1/cuentas',
      method: RequestMethod.POST,
    });

    consumer.apply(UsuariosProxyMiddleware).forRoutes(
      { path: 'api/v1/sesiones', method: RequestMethod.ALL },
      // POST público y, para el admin, GET y /:id/autorizacion|rechazo (E3-85)
      { path: 'api/v1/solicitudes-alta{/*ruta}', method: RequestMethod.ALL },
      // POST /codigos-activacion y GET /codigos-activacion/:id (E3-22)
      { path: 'api/v1/codigos-activacion{/*ruta}', method: RequestMethod.ALL },
      // POST /cuentas: activación con código (E3-24)
      { path: 'api/v1/cuentas', method: RequestMethod.POST },
      // Límites de uso del gestor (E3-147)
      { path: 'api/v1/limites-uso', method: RequestMethod.ALL },
    );

    // Va antes que el proxy de estaciones: el listado sale de Redis si está, y
    // las escrituras que lo cambian borran la clave. Lo demás no pasa por aquí.
    consumer
      .apply(EstacionesCacheMiddleware)
      .forRoutes(
        { path: 'api/v1/estaciones', method: RequestMethod.GET },
        { path: 'api/v1/estaciones', method: RequestMethod.POST },
        { path: 'api/v1/estaciones/:id', method: RequestMethod.PATCH },
        { path: 'api/v1/estaciones/:id', method: RequestMethod.DELETE },
      );

    // Con `{/*ruta}` entran también sus subrecursos (/estaciones/:id/...).
    consumer.apply(EstacionesProxyMiddleware).forRoutes(
      {
        path: 'api/v1/estaciones{/*ruta}',
        method: RequestMethod.ALL,
      },
      {
        path: 'api/v1/bicicletas{/*ruta}',
        method: RequestMethod.ALL,
      },
    );

    consumer.apply(PrestamosProxyMiddleware).forRoutes({
      path: 'api/v1/alquileres{/*ruta}',
      method: RequestMethod.ALL,
    });

    // Solo la consulta del gestor: las incidencias se crean con eventos (E3-113).
    consumer.apply(IncidenciasProxyMiddleware).forRoutes({
      path: 'api/v1/incidencias',
      method: RequestMethod.GET,
    });
  }
}
