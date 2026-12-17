import { DomainError } from '@app/shared';

/** Falta el nombre de la calle o el código postal. */
export class DireccionNoValidaError implements DomainError {
  readonly errorMessage = 'La dirección no es válida';

  private constructor() {
    /* empty */
  }

  static create(): DireccionNoValidaError {
    return new DireccionNoValidaError();
  }
}
