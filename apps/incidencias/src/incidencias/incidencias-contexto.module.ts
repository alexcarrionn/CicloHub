import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SeguridadModule } from '@app/contratos';
import { IncidenciasController } from './api/incidencias.controller';
import { ProyectorIncidencias } from './aplicacion/proyector-incidencias';
import { ServicioIncidencias } from './aplicacion/servicio-incidencias';
import { ServicioIncidenciasImpl } from './aplicacion/servicio-incidencias-impl';
import { VistaIncidencias } from './aplicacion/vista-incidencias';
import { RepositorioIncidencias } from './dominio/repositorio-incidencias';
import { ConsumidorAveriaReportada } from './infraestructura/consumidor-averia-reportada';
import { ConsumidorEstacionLlena } from './infraestructura/consumidor-estacion-llena';
import {
  IncidenciaEntity,
  IncidenciaSchema,
} from './infraestructura/incidencia.entity';
import { RepositorioIncidenciasKurrentDb } from './infraestructura/repositorio-incidencias-kurrentdb';
import { SuscripcionIncidenciasKurrentDb } from './infraestructura/suscripcion-incidencias-kurrentdb';
import { VistaIncidenciasMongo } from './infraestructura/vista-incidencias-mongo';

/**
 * Contexto de incidencias (E3-18 y E3-112) con Event Sourcing y CQRS:
 * - escritura: `AveriaReportada` o `EstacionLlena` (Kafka) → servicio →
 *   eventos en KurrentDB;
 * - lectura: suscripción a KurrentDB → proyector → colección de MongoDB,
 *   que consulta el gestor en `GET /incidencias` (E3-113).
 */
@Module({
  imports: [
    SeguridadModule,
    MongooseModule.forFeature([
      { name: IncidenciaEntity.name, schema: IncidenciaSchema },
    ]),
  ],
  controllers: [IncidenciasController],
  providers: [
    { provide: ServicioIncidencias, useClass: ServicioIncidenciasImpl },
    {
      provide: RepositorioIncidencias,
      useClass: RepositorioIncidenciasKurrentDb,
    },
    { provide: VistaIncidencias, useClass: VistaIncidenciasMongo },
    ProyectorIncidencias,
    ConsumidorAveriaReportada,
    ConsumidorEstacionLlena,
    SuscripcionIncidenciasKurrentDb,
  ],
})
export class IncidenciasContextoModule {}
