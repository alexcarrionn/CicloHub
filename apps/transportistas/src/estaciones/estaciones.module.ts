import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CiclohubModule } from '../ciclohub/ciclohub.module';
import { EstacionInscritaGuard } from './api/estacion-inscrita.guard';
import { EstacionesController } from './api/estaciones.controller';
import { ServicioEstaciones } from './aplicacion/servicio-estaciones';
import { ServicioEstacionesImpl } from './aplicacion/servicio-estaciones-impl';
import { CatalogoEstaciones } from './dominio/catalogo-estaciones';
import { RepositorioInscripciones } from './dominio/repositorio-inscripciones';
import { CatalogoEstacionesCiclohub } from './infraestructura/catalogo-estaciones-ciclohub';
import { RepositorioInscripcionesJsonServer } from './infraestructura/repositorio-inscripciones-json-server';

/** Los mismos valores que usa TransportistasModule para json-server. */
const URL_JSON_SERVER_POR_DEFECTO = 'http://127.0.0.1:3006';
const TIEMPO_MAXIMO_MS = 5000;

@Module({
  imports: [
    CiclohubModule,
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
  controllers: [EstacionesController],
  providers: [
    EstacionInscritaGuard,
    { provide: ServicioEstaciones, useClass: ServicioEstacionesImpl },
    { provide: CatalogoEstaciones, useClass: CatalogoEstacionesCiclohub },
    {
      provide: RepositorioInscripciones,
      useClass: RepositorioInscripcionesJsonServer,
    },
  ],
  exports: [CatalogoEstaciones, ServicioEstaciones, EstacionInscritaGuard],
})
export class EstacionesModule {}
