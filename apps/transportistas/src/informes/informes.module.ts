import { Module } from '@nestjs/common';
import axios from 'axios';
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

/** URL de json-server en desarrollo si no se indica `JSON_SERVER_URL`. */
export const URL_JSON_SERVER_POR_DEFECTO = 'http://127.0.0.1:3006';
const TIEMPO_MAXIMO_JSON_SERVER_MS = 5000;

@Module({
  controllers: [InformesController],
  providers: [
    GraficasInforme,
    { provide: Reloj, useClass: RelojSistema },
    { provide: GeneradorInformePdf, useClass: GeneradorInformePdfKit },
    { provide: ServicioInformes, useClass: ServicioInformesImpl },
    {
      provide: RepositorioActividad,
      useFactory: () =>
        new RepositorioActividadJsonServer(
          axios.create({
            baseURL: process.env.JSON_SERVER_URL ?? URL_JSON_SERVER_POR_DEFECTO,
            timeout: TIEMPO_MAXIMO_JSON_SERVER_MS,
          }),
        ),
    },
  ],
})
export class InformesModule {}
