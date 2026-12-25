import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { TransportistasModule } from '../transportistas/transportistas.module';
import { AutenticacionController } from './api/autenticacion.controller';
import { LimiteLoginMiddleware } from './api/limite-login.middleware';
import { ServicioAutenticacion } from './aplicacion/servicio-autenticacion';
import { ServicioAutenticacionImpl } from './aplicacion/servicio-autenticacion-impl';

@Module({
  // De transportistas usa el repositorio de cuentas y el cifrador.
  imports: [TransportistasModule],
  controllers: [AutenticacionController],
  providers: [
    { provide: ServicioAutenticacion, useClass: ServicioAutenticacionImpl },
  ],
})
export class AutenticacionModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(LimiteLoginMiddleware)
      .forRoutes({ path: 'login', method: RequestMethod.POST });
  }
}
