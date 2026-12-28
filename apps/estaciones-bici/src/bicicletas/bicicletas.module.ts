import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MensajeOutboxEntity } from '@app/persistencia';
import { EstacionesModule } from '../estaciones/estaciones.module';
import { BicicletasController } from './api/bicicletas.controller';
import { TrasladosController } from './api/traslados.controller';
import { LimitesGestor } from './aplicacion/limites-gestor';
import { Reloj } from './aplicacion/reloj';
import { ServicioBicicletas } from './aplicacion/servicio-bicicletas';
import { ServicioBicicletasImpl } from './aplicacion/servicio-bicicletas-impl';
import { ServicioTraslados } from './aplicacion/servicio-traslados';
import { ServicioTrasladosImpl } from './aplicacion/servicio-traslados-impl';
import { Transaccion } from './aplicacion/transaccion';
import { BicicletaEntity } from './infraestructura/bicicleta.entity';
import { LimitesGestorProvisional } from './infraestructura/limites-gestor-provisional';
import { PasoPorEstacionEntity } from './infraestructura/paso-por-estacion.entity';
import { RelojSistema } from './infraestructura/reloj-sistema';
import { TransaccionTypeorm } from './infraestructura/transaccion-typeorm';
import { EventoProcesadoEntity } from './infraestructura/evento-procesado.entity';
import { ConsumidorBicicletaAlquilada } from './infraestructura/consumidor-bicicleta-alquilada';
import { ServicioBicicletaAlquilada } from './aplicacion/servicio-bicicleta-alquilada';
import { ServicioBicicletaAlquiladaImpl } from './aplicacion/servicio-bicicleta-alquilada-impl';
import { DevolucionEntity } from './infraestructura/devolucion.entity';
import { DevolucionesController } from './api/devoluciones.controller';
import { ServicioDevoluciones } from './aplicacion/servicio-devoluciones';
import { ServicioDevolucionesImpl } from './aplicacion/servicio-devoluciones-impl';
import { ConsumidorLiberarAnclaje } from './infraestructura/consumidor-liberar-anclaje';

/** Contexto de bicicletas: su alta y llevarlas de una estación a otra. */
@Module({
  // EstacionesModule da las tablas de estaciones y EstacionesModule da las tablas de estaciones y SeguridadModule, que usan los guards.
  imports: [
    TypeOrmModule.forFeature([
      BicicletaEntity,
      PasoPorEstacionEntity,
      MensajeOutboxEntity,
      EventoProcesadoEntity,
      DevolucionEntity,
    ]),
    EstacionesModule,
  ],
  controllers: [
    BicicletasController,
    TrasladosController,
    DevolucionesController,
  ],
  providers: [
    { provide: ServicioBicicletas, useClass: ServicioBicicletasImpl },
    { provide: ServicioTraslados, useClass: ServicioTrasladosImpl },
    {
      provide: ServicioBicicletaAlquilada,
      useClass: ServicioBicicletaAlquiladaImpl,
    },
    { provide: Reloj, useClass: RelojSistema },
    // Los repositorios los crea ella, para que compartan la transacción.
    { provide: Transaccion, useClass: TransaccionTypeorm },
    ConsumidorBicicletaAlquilada,
    { provide: ServicioDevoluciones, useClass: ServicioDevolucionesImpl },
    ConsumidorLiberarAnclaje,
    // PROVISIONAL: hasta decidir cómo llega el plan del gestor a este servicio.
    { provide: LimitesGestor, useClass: LimitesGestorProvisional },
  ],
})
export class BicicletasModule {}
