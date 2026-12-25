import { MensajeOutboxEntity } from '@app/persistencia';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServicioAlquileres } from './aplicacion/servicio-alquileres';
import { ServicioAlquileresImpl } from './aplicacion/servicio-alquileres-impl';
import { Reloj } from './aplicacion/reloj';
import { TransaccionAlquileres } from './aplicacion/transaccion-alquileres';
import { AlquilerEntity } from './infraestructura/alquiler.entity';
import { BicicletaAlquilableEntity } from './infraestructura/bicicleta-alquilable.entity';
import { EventoProcesadoEntity } from './infraestructura/evento-procesado.entity';
import { LimitesUsoEntity } from './infraestructura/limites-uso.entity';
import { RelojSistema } from './infraestructura/reloj-sistema';
import { TransaccionAlquileresTypeorm } from './infraestructura/transaccion-alquileres-typeorm';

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
  ],
  providers: [
    { provide: ServicioAlquileres, useClass: ServicioAlquileresImpl },
    { provide: TransaccionAlquileres, useClass: TransaccionAlquileresTypeorm },
    { provide: Reloj, useClass: RelojSistema },
  ],
  exports: [ServicioAlquileres],
})
export class AlquileresModule {}
