import { Module } from '@nestjs/common';
import { AutenticacionModule } from '../autenticacion/autenticacion.module';
import { SolicitudesAltaController } from './api/solicitudes-alta.controller';
import { ServicioSolicitudesAlta } from './aplicacion/servicio-solicitudes-alta';
import { ServicioSolicitudesAltaImpl } from './aplicacion/servicio-solicitudes-alta-impl';
import { RepositorioSolicitudesAlta } from './dominio/repositorio-solicitudes-alta';
import { RepositorioSolicitudesAltaEnMemoria } from './infraestructura/repositorio-solicitudes-alta-en-memoria';

/** Contexto de gestores: solicitudes de alta con plan. */
@Module({
  // De autenticación usa el repositorio de usuarios y el cifrador.
  imports: [AutenticacionModule],
  controllers: [SolicitudesAltaController],
  providers: [
    { provide: ServicioSolicitudesAlta, useClass: ServicioSolicitudesAltaImpl },
    // PROVISIONAL: se cambia por el de TypeORM en el siguiente commit.
    {
      provide: RepositorioSolicitudesAlta,
      useClass: RepositorioSolicitudesAltaEnMemoria,
    },
  ],
})
export class GestoresModule {}
