import { Module } from '@nestjs/common';
import { ActividadModule } from '../actividad/actividad.module';
import { EstacionesModule } from '../estaciones/estaciones.module';
import { InformesController } from './api/informes.controller';
import { GeneradorInformePdf } from './aplicacion/generador-informe-pdf';
import { Reloj } from './aplicacion/reloj';
import { ServicioInformes } from './aplicacion/servicio-informes';
import { ServicioInformesImpl } from './aplicacion/servicio-informes-impl';
import { GeneradorInformePdfKit } from './infraestructura/generador-informe-pdfkit';
import { GraficasInforme } from './infraestructura/graficas-informe';
import { RelojSistema } from './infraestructura/reloj-sistema';

@Module({
  imports: [ActividadModule, EstacionesModule],
  controllers: [InformesController],
  providers: [
    GraficasInforme,
    { provide: Reloj, useClass: RelojSistema },
    { provide: GeneradorInformePdf, useClass: GeneradorInformePdfKit },
    { provide: ServicioInformes, useClass: ServicioInformesImpl },
  ],
})
export class InformesModule {}
