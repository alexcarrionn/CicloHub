import { Module } from '@nestjs/common';
import { EstacionesModule } from '../estaciones/estaciones.module';
import { BicicletasController } from './api/bicicletas.controller';
import { LimitesGestor } from './aplicacion/limites-gestor';
import { ServicioBicicletas } from './aplicacion/servicio-bicicletas';
import { ServicioBicicletasImpl } from './aplicacion/servicio-bicicletas-impl';
import { RepositorioBicicletas } from './dominio/repositorio-bicicletas';
import { LimitesGestorProvisional } from './infraestructura/limites-gestor-provisional';
import { RepositorioBicicletasEnMemoria } from './infraestructura/repositorio-bicicletas-en-memoria';

/** Contexto de bicicletas: por ahora, su alta. */
@Module({
  // Da el repositorio de estaciones y lo que necesita JwtGuard. El repositorio
  // no se registra otra vez aquí: sería otro distinto, sin estaciones.
  imports: [EstacionesModule],
  controllers: [BicicletasController],
  providers: [
    { provide: ServicioBicicletas, useClass: ServicioBicicletasImpl },
    // PROVISIONAL: se cambia por el de TypeORM cuando esté la base de datos.
    {
      provide: RepositorioBicicletas,
      useClass: RepositorioBicicletasEnMemoria,
    },
    // PROVISIONAL: hasta decidir cómo llega el plan del gestor a este servicio.
    { provide: LimitesGestor, useClass: LimitesGestorProvisional },
  ],
})
export class BicicletasModule {}
