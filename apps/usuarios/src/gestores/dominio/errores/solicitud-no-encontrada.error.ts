import { DomainError } from '@app/shared';

/** No hay ninguna solicitud de alta con ese id. */
export class SolicitudNoEncontradaError implements DomainError {
  readonly errorMessage = 'No existe la solicitud de alta';

  private constructor() {
    /* empty */
  }

  static create(): SolicitudNoEncontradaError {
    return new SolicitudNoEncontradaError();
  }
}
