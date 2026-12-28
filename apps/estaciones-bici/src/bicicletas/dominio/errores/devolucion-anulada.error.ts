import { DomainError } from '@app/shared';

/** prestamos ya ha anulado este intento de devolución con `LiberarAnclaje`. */
export class DevolucionAnuladaError implements DomainError {
  readonly errorMessage = 'Este intento de devolución ya se ha anulado';

  private constructor() {
    /* empty */
  }

  static create(): DevolucionAnuladaError {
    return new DevolucionAnuladaError();
  }
}
