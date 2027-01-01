import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeguridadModule } from '@app/contratos';
import { MensajeOutboxEntity } from '@app/persistencia';
import { AutenticacionModule } from '../autenticacion/autenticacion.module';
import { RevisionSolicitudesController } from './api/revision-solicitudes.controller';
import { SolicitudesAltaController } from './api/solicitudes-alta.controller';
import { LimitesUsoController } from './api/limites-uso.controller';
import { ServicioSolicitudesAlta } from './aplicacion/servicio-solicitudes-alta';
import { ServicioSolicitudesAltaImpl } from './aplicacion/servicio-solicitudes-alta-impl';
import { ServicioRevisionSolicitudes } from './aplicacion/servicio-revision-solicitudes';
import { ServicioRevisionSolicitudesImpl } from './aplicacion/servicio-revision-solicitudes-impl';
import { ServicioLimitesUso } from './aplicacion/servicio-limites-uso';
import { ServicioLimitesUsoImpl } from './aplicacion/servicio-limites-uso-impl';
import { Transaccion } from './aplicacion/transaccion';
import { Reloj } from '../codigos-activacion/dominio/reloj';
import { RelojSistema } from '../codigos-activacion/infraestructura/reloj-sistema';
import { RepositorioSolicitudesAlta } from './dominio/repositorio-solicitudes-alta';
import { RepositorioGestores } from './dominio/repositorio-gestores';
import { GestorEntity } from './infraestructura/gestor.entity';
import { RepositorioSolicitudesAltaTypeorm } from './infraestructura/repositorio-solicitudes-alta-typeorm';
import { RepositorioGestoresTypeorm } from './infraestructura/repositorio-gestores-typeorm';
import { SolicitudAltaEntity } from './infraestructura/solicitud-alta.entity';
import { TransaccionTypeorm } from './infraestructura/transaccion-typeorm';

/**
 * Contexto de gestores: solicitudes de alta con plan (E3-19) y su revisión
 * por el admin, que crea el gestor (E3-85).
 */
@Module({
  // De autenticación usa el repositorio de usuarios y el cifrador.
  imports: [
    AutenticacionModule,
    // Guards del JWT y de roles: la revisión es solo para el admin.
    SeguridadModule,
    TypeOrmModule.forFeature([
      SolicitudAltaEntity,
      GestorEntity,
      MensajeOutboxEntity,
    ]),
  ],
  controllers: [
    SolicitudesAltaController,
    RevisionSolicitudesController,
    LimitesUsoController,
  ],
  providers: [
    { provide: ServicioSolicitudesAlta, useClass: ServicioSolicitudesAltaImpl },
    {
      provide: RepositorioSolicitudesAlta,
      useClass: RepositorioSolicitudesAltaTypeorm,
    },
    {
      provide: ServicioRevisionSolicitudes,
      useClass: ServicioRevisionSolicitudesImpl,
    },
    { provide: ServicioLimitesUso, useClass: ServicioLimitesUsoImpl },
    { provide: RepositorioGestores, useClass: RepositorioGestoresTypeorm },
    { provide: Transaccion, useClass: TransaccionTypeorm },
    { provide: Reloj, useClass: RelojSistema },
  ],
  // La activación de cuentas rechaza el email de una solicitud pendiente.
  exports: [RepositorioSolicitudesAlta],
})
export class GestoresModule {}
