import { RepositorioEnMemoria } from '@app/shared';
import { Email } from '../../autenticacion/dominio/email';
import { RepositorioSolicitudesAlta } from '../dominio/repositorio-solicitudes-alta';
import { SolicitudAlta } from '../dominio/solicitud-alta';

/**
 * Repositorio en memoria, para las pruebas y hasta que esté la base de datos.
 * Después se sustituye en el módulo por el de TypeORM.
 */
export class RepositorioSolicitudesAltaEnMemoria
  extends RepositorioEnMemoria<SolicitudAlta>
  implements RepositorioSolicitudesAlta
{
  findPendienteByEmail(email: Email): Promise<SolicitudAlta | null> {
    return Promise.resolve(
      this.todas().find(
        (solicitud) =>
          solicitud.estaPendiente() && solicitud.email.equals(email),
      ) ?? null,
    );
  }
}
