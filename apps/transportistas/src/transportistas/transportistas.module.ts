import { HttpModule } from '@nestjs/axios';
import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LimiteRegistroMiddleware } from './api/limite-registro.middleware';
import { RegistroController } from './api/registro.controller';
import { ServicioTransportistas } from './aplicacion/servicio-transportistas';
import { ServicioTransportistasImpl } from './aplicacion/servicio-transportistas-impl';
import { CifradorContrasenas } from './dominio/cifrador-contrasenas';
import { RepositorioTransportistas } from './dominio/repositorio-transportistas';
import { CifradorContrasenasBcrypt } from './infraestructura/cifrador-contrasenas-bcrypt';
import { RepositorioTransportistasJsonServer } from './infraestructura/repositorio-transportistas-json-server';

const URL_POR_DEFECTO = 'http://127.0.0.1:3006';
const TIEMPO_MAXIMO_MS = 5000;

@Module({
  imports: [
    HttpModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configuracion: ConfigService) => ({
        baseURL: configuracion.get<string>('JSON_SERVER_URL', URL_POR_DEFECTO),
        timeout: TIEMPO_MAXIMO_MS,
      }),
    }),
  ],
  controllers: [RegistroController],
  providers: [
    { provide: ServicioTransportistas, useClass: ServicioTransportistasImpl },
    { provide: CifradorContrasenas, useClass: CifradorContrasenasBcrypt },
    {
      provide: RepositorioTransportistas,
      useClass: RepositorioTransportistasJsonServer,
    },
  ],
  exports: [RepositorioTransportistas, CifradorContrasenas],
})
export class TransportistasModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(LimiteRegistroMiddleware)
      .forRoutes({ path: 'registro', method: RequestMethod.POST });
  }
}
