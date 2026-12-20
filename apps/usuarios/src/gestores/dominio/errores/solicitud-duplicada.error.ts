import { DomainError } from '@app/shared';

/** Ya hay una solicitud pendiente o un usuario con ese email. */
export class SolicitudDuplicadaError implements DomainError {
  // No se dice cuál de los dos casos es ni se incluye el email.
  readonly errorMessage = 'Ya existe una solicitud o una cuenta con ese email';

  private constructor() {
    /* empty */
  }

  static create(): SolicitudDuplicadaError {
    return new SolicitudDuplicadaError();
  }
}
