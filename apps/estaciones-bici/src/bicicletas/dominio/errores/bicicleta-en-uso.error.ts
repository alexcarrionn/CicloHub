import { DomainError } from '@app/shared';

/** la bicicleta esta en uso actualmente */
export class BicicletaEnUsoError implements DomainError {
  readonly errorMessage = 'La bicicleta está en uso';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaEnUsoError {
    return new BicicletaEnUsoError();
  }
}
