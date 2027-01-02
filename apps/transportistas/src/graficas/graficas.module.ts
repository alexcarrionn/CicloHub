import { Module } from '@nestjs/common';
import { ActividadModule } from '../actividad/actividad.module';
import { EstacionesModule } from '../estaciones/estaciones.module';
import { GraficasController } from './api/graficas.controller';
import { ServicioGraficas } from './aplicacion/servicio-graficas';
import { ServicioGraficasImpl } from './aplicacion/servicio-graficas-impl';

/** Datos de las gráficas del transportista (E3-93). */
@Module({
  imports: [ActividadModule, EstacionesModule],
  controllers: [GraficasController],
  providers: [{ provide: ServicioGraficas, useClass: ServicioGraficasImpl }],
})
export class GraficasModule {}
