import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AutenticacionModule } from '../autenticacion/autenticacion.module';
import { SolicitudesAltaController } from './api/solicitudes-alta.controller';
import { ServicioSolicitudesAlta } from './aplicacion/servicio-solicitudes-alta';
import { ServicioSolicitudesAltaImpl } from './aplicacion/servicio-solicitudes-alta-impl';
import { RepositorioSolicitudesAlta } from './dominio/repositorio-solicitudes-alta';
import { RepositorioSolicitudesAltaTypeorm } from './infraestructura/repositorio-solicitudes-alta-typeorm';
import { SolicitudAltaEntity } from './infraestructura/solicitud-alta.entity';

/** Contexto de gestores: solicitudes de alta con plan. */
@Module({
  // De autenticación usa el repositorio de usuarios y el cifrador.
  imports: [
    AutenticacionModule,
    TypeOrmModule.forFeature([SolicitudAltaEntity]),
  ],
  controllers: [SolicitudesAltaController],
  providers: [
    { provide: ServicioSolicitudesAlta, useClass: ServicioSolicitudesAltaImpl },
    {
      provide: RepositorioSolicitudesAlta,
      useClass: RepositorioSolicitudesAltaTypeorm,
    },
  ],
  // La activación de cuentas rechaza el email de una solicitud pendiente.
  exports: [RepositorioSolicitudesAlta],
})
export class GestoresModule {}
