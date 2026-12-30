import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ActividadController } from './api/actividad.controller';
import { ServicioActividadTransportista } from './aplicacion/servicio-actividad-transportista';
import { ServicioActividadTransportistaImpl } from './aplicacion/servicio-actividad-transportista-impl';
import { RepositorioActividad } from './dominio/repositorio-actividad';
import { RepositorioActividadJsonServer } from './infraestructura/repositorio-actividad-json-server';

const URL_JSON_SERVER_POR_DEFECTO = 'http://127.0.0.1:3006';
const TIEMPO_MAXIMO_MS = 5000;

/** Actividad propia del transportista guardada por la aplicación web. */
@Module({
  imports: [
    HttpModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configuracion: ConfigService) => ({
        baseURL: configuracion.get<string>(
          'JSON_SERVER_URL',
          URL_JSON_SERVER_POR_DEFECTO,
        ),
        timeout: TIEMPO_MAXIMO_MS,
      }),
    }),
  ],
  controllers: [ActividadController],
  providers: [
    { provide: RepositorioActividad, useClass: RepositorioActividadJsonServer },
    {
      provide: ServicioActividadTransportista,
      useClass: ServicioActividadTransportistaImpl,
    },
  ],
  exports: [RepositorioActividad, ServicioActividadTransportista],
})
export class ActividadModule {}
