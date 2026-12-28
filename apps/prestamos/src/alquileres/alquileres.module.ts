import { MensajeOutboxEntity } from '@app/persistencia';
import { SeguridadModule } from '@app/contratos';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServicioAlquileres } from './aplicacion/servicio-alquileres';
import { ServicioAlquileresImpl } from './aplicacion/servicio-alquileres-impl';
import { OcupacionAnclajes } from './aplicacion/ocupacion-anclajes';
import { ServicioDevoluciones } from './aplicacion/servicio-devoluciones';
import { ServicioDevolucionesImpl } from './aplicacion/servicio-devoluciones-impl';
import { OcupacionAnclajesHttp } from './infraestructura/ocupacion-anclajes-http';
import { Reloj } from './aplicacion/reloj';
import { ServicioProyeccionesAlquileres } from './aplicacion/servicio-proyecciones-alquileres';
import { ServicioProyeccionesAlquileresImpl } from './aplicacion/servicio-proyecciones-alquileres-impl';
import { TransaccionAlquileres } from './aplicacion/transaccion-alquileres';
import { AlquilerEntity } from './infraestructura/alquiler.entity';
import { BicicletaAlquilableEntity } from './infraestructura/bicicleta-alquilable.entity';
import { EventoProcesadoEntity } from './infraestructura/evento-procesado.entity';
import { ConsumidorEventosAlquileres } from './infraestructura/consumidor-eventos-alquileres';
import { LimitesUsoEntity } from './infraestructura/limites-uso.entity';
import { RelojSistema } from './infraestructura/reloj-sistema';
import { TransaccionAlquileresTypeorm } from './infraestructura/transaccion-alquileres-typeorm';
import { AlquileresController } from './api/alquileres.controller';

/** Contexto de alquileres y sus proyecciones PostgreSQL. */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      AlquilerEntity,
      BicicletaAlquilableEntity,
      LimitesUsoEntity,
      EventoProcesadoEntity,
      MensajeOutboxEntity,
    ]),
    SeguridadModule,
  ],
  controllers: [AlquileresController],
  providers: [
    { provide: ServicioAlquileres, useClass: ServicioAlquileresImpl },
    { provide: ServicioDevoluciones, useClass: ServicioDevolucionesImpl },
    { provide: OcupacionAnclajes, useClass: OcupacionAnclajesHttp },
    {
      provide: ServicioProyeccionesAlquileres,
      useClass: ServicioProyeccionesAlquileresImpl,
    },
    { provide: TransaccionAlquileres, useClass: TransaccionAlquileresTypeorm },
    { provide: Reloj, useClass: RelojSistema },
    ConsumidorEventosAlquileres,
  ],
  exports: [ServicioAlquileres],
})
export class AlquileresModule {}
