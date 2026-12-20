import { DomainError } from '@app/shared';

/** La contraseña no llega a la longitud mínima. */
export class ContrasenaNoValidaError implements DomainError {
  readonly errorMessage = 'La contraseña es demasiado corta';

  private constructor() {
    /* empty */
  }

  static create(): ContrasenaNoValidaError {
    return new ContrasenaNoValidaError();
  }
}
