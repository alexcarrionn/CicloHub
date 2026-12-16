import { Repository } from '@app/shared';
import { Email } from '../../autenticacion/dominio/email';
import { SolicitudAlta } from './solicitud-alta';

/**
 * Puerto del almacén de solicitudes de alta. No filtra por gestor: las
 * solicitudes no son de ningún gestor y solo las gestiona el admin.
 */
export abstract class RepositorioSolicitudesAlta extends Repository<SolicitudAlta> {
  /** La solicitud pendiente con ese email, o `null` si no hay ninguna. */
  abstract findPendienteByEmail(email: Email): Promise<SolicitudAlta | null>;
}
