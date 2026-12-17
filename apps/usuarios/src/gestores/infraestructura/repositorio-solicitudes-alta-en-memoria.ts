import { Either, left, RepositorioEnMemoria, right } from '@app/shared';
import { Email } from '../../autenticacion/dominio/email';
import { SolicitudDuplicadaError } from '../dominio/errores/solicitud-duplicada.error';
import { RepositorioSolicitudesAlta } from '../dominio/repositorio-solicitudes-alta';
import { SolicitudAlta } from '../dominio/solicitud-alta';

/** Repositorio en memoria, para las pruebas unitarias del servicio. */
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

  async guardarNueva(
    solicitud: SolicitudAlta,
  ): Promise<Either<SolicitudDuplicadaError, void>> {
    if (await this.findPendienteByEmail(solicitud.email)) {
      return left(SolicitudDuplicadaError.create());
    }
    await this.save(solicitud);
    return right(undefined);
  }
}
