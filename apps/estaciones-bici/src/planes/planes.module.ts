import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventoProcesadoEntity } from '../bicicletas/infraestructura/evento-procesado.entity';
import { LimitesGestor } from './aplicacion/limites-gestor';
import { LimitesGestorImpl } from './aplicacion/limites-gestor-impl';
import { ServicioPlanes } from './aplicacion/servicio-planes';
import { ServicioPlanesImpl } from './aplicacion/servicio-planes-impl';
import { TransaccionPlanes } from './aplicacion/transaccion-planes';
import { RepositorioPlanes } from './dominio/repositorio-planes';
import { ConsumidorGestorAutorizado } from './infraestructura/consumidor-gestor-autorizado';
import { PlanGestorEntity } from './infraestructura/plan-gestor.entity';
import { RepositorioPlanesTypeorm } from './infraestructura/repositorio-planes-typeorm';
import { TransaccionPlanesTypeorm } from './infraestructura/transaccion-planes-typeorm';

/** Copia del plan de cada gestor y los máximos que le corresponden (E3-208). */
@Module({
  imports: [
    TypeOrmModule.forFeature([PlanGestorEntity, EventoProcesadoEntity]),
  ],
  providers: [
    { provide: LimitesGestor, useClass: LimitesGestorImpl },
    { provide: ServicioPlanes, useClass: ServicioPlanesImpl },
    { provide: RepositorioPlanes, useClass: RepositorioPlanesTypeorm },
    { provide: TransaccionPlanes, useClass: TransaccionPlanesTypeorm },
    ConsumidorGestorAutorizado,
  ],
  // Lo usan las altas de estaciones y de bicicletas.
  exports: [LimitesGestor],
})
export class PlanesModule {}
