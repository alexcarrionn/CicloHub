import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InformesController } from './api/informes.controller';
import { GeneradorInformePdf } from './aplicacion/generador-informe-pdf';
import { Reloj } from './aplicacion/reloj';
import { ServicioInformes } from './aplicacion/servicio-informes';
import { ServicioInformesImpl } from './aplicacion/servicio-informes-impl';
import { RepositorioActividad } from './dominio/repositorio-actividad';
import { GeneradorInformePdfKit } from './infraestructura/generador-informe-pdfkit';
import { GraficasInforme } from './infraestructura/graficas-informe';
import { RelojSistema } from './infraestructura/reloj-sistema';
import { RepositorioActividadJsonServer } from './infraestructura/repositorio-actividad-json-server';

/** Los mismos valores que usa TransportistasModule para json-server. */
const URL_JSON_SERVER_POR_DEFECTO = 'http://127.0.0.1:3006';
const TIEMPO_MAXIMO_MS = 5000;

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
  controllers: [InformesController],
  providers: [
    GraficasInforme,
    { provide: Reloj, useClass: RelojSistema },
    { provide: GeneradorInformePdf, useClass: GeneradorInformePdfKit },
    { provide: ServicioInformes, useClass: ServicioInformesImpl },
    { provide: RepositorioActividad, useClass: RepositorioActividadJsonServer },
  ],
})
export class InformesModule {}
