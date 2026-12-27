import { DomainError } from '@app/shared';

/** la bicicleta esta dada de baja */
export class BicicletaDadaDeBajaError implements DomainError {
  readonly errorMessage = 'La bicicleta ya está dada de baja';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaDadaDeBajaError {
    return new BicicletaDadaDeBajaError();
  }
}
