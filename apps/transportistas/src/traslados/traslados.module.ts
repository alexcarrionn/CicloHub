import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CiclohubModule } from '../ciclohub/ciclohub.module';
import { EstacionesModule } from '../estaciones/estaciones.module';
import { TrasladosController } from './api/traslados.controller';
import { Reloj } from './aplicacion/reloj';
import { ServicioTraslados } from './aplicacion/servicio-traslados';
import { ServicioTrasladosImpl } from './aplicacion/servicio-traslados-impl';
import { ApiCicloHub } from './dominio/api-ciclohub';
import { RepositorioTraslados } from './dominio/repositorio-traslados';
import { ApiCicloHubHttp } from './infraestructura/api-ciclohub-http';
import { RelojSistema } from './infraestructura/reloj-sistema';
import { RepositorioTrasladosJsonServer } from './infraestructura/repositorio-traslados-json-server';

/** Los mismos valores que usa TransportistasModule para json-server. */
const URL_JSON_SERVER_POR_DEFECTO = 'http://127.0.0.1:3006';
const TIEMPO_MAXIMO_MS = 5000;

@Module({
  imports: [
    // ClienteCiclohub para mover la bici, y el guard de inscripción (E3-89).
    CiclohubModule,
    EstacionesModule,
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
  controllers: [TrasladosController],
  providers: [
    { provide: Reloj, useClass: RelojSistema },
    { provide: ServicioTraslados, useClass: ServicioTrasladosImpl },
    { provide: ApiCicloHub, useClass: ApiCicloHubHttp },
    { provide: RepositorioTraslados, useClass: RepositorioTrasladosJsonServer },
  ],
})
export class TrasladosModule {}
