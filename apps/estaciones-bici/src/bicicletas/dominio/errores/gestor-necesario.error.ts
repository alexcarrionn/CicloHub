import { DomainError } from '@app/shared';

/** La bicicleta no tiene gestor. */
export class GestorNecesarioError implements DomainError {
  readonly errorMessage = 'La bicicleta necesita el id de su gestor';

  private constructor() {
    /* empty */
  }

  static create(): GestorNecesarioError {
    return new GestorNecesarioError();
  }
}
