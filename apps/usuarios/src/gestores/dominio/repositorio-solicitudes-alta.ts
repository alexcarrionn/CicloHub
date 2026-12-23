import { Either, Repository } from '@app/shared';
import { Email } from '../../autenticacion/dominio/email';
import { SolicitudDuplicadaError } from './errores/solicitud-duplicada.error';
import { SolicitudAlta } from './solicitud-alta';

/**
 * Puerto del almacén de solicitudes de alta. No filtra por gestor: las
 * solicitudes no son de ningún gestor y solo las gestiona el admin.
 */
export abstract class RepositorioSolicitudesAlta extends Repository<SolicitudAlta> {
  /** La solicitud pendiente con ese email, o `null` si no hay ninguna. */
  abstract findPendienteByEmail(email: Email): Promise<SolicitudAlta | null>;

  /** Las pendientes de revisar, de la más antigua a la más reciente (E3-85). */
  abstract findPendientes(): Promise<SolicitudAlta[]>;

  /**
   * Como `findById`, pero dentro de una transacción deja la fila bloqueada
   * hasta el final. Así, si dos admins revisan la misma solicitud a la vez, el
   * segundo espera y ya la ve revisada: no se crean dos gestores.
   */
  abstract findByIdParaRevisar(id: string): Promise<SolicitudAlta | null>;

  /**
   * Guarda una solicitud nueva. Si ya hay otra pendiente con el mismo email
   * devuelve `SolicitudDuplicadaError`: pasa cuando llegan dos a la vez y las
   * dos superan la comprobación previa del servicio.
   */
  abstract guardarNueva(
    solicitud: SolicitudAlta,
  ): Promise<Either<SolicitudDuplicadaError, void>>;
}
