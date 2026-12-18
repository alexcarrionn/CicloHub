import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EstacionesModule } from '../estaciones/estaciones.module';
import { BicicletasController } from './api/bicicletas.controller';
import { LimitesGestor } from './aplicacion/limites-gestor';
import { ServicioBicicletas } from './aplicacion/servicio-bicicletas';
import { ServicioBicicletasImpl } from './aplicacion/servicio-bicicletas-impl';
import { Transaccion } from './aplicacion/transaccion';
import { BicicletaEntity } from './infraestructura/bicicleta.entity';
import { LimitesGestorProvisional } from './infraestructura/limites-gestor-provisional';
import { TransaccionTypeorm } from './infraestructura/transaccion-typeorm';

/** Contexto de bicicletas: por ahora, su alta. */
@Module({
  // EstacionesModule da las tablas de estaciones y lo que necesita JwtGuard.
  imports: [TypeOrmModule.forFeature([BicicletaEntity]), EstacionesModule],
  controllers: [BicicletasController],
  providers: [
    { provide: ServicioBicicletas, useClass: ServicioBicicletasImpl },
    // Los repositorios los crea ella, para que compartan la transacción.
    { provide: Transaccion, useClass: TransaccionTypeorm },
    // PROVISIONAL: hasta decidir cómo llega el plan del gestor a este servicio.
    { provide: LimitesGestor, useClass: LimitesGestorProvisional },
  ],
})
export class BicicletasModule {}
