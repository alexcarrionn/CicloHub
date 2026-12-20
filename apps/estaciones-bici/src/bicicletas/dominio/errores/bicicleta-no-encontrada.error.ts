import { DomainError } from '@app/shared';

/** La bicicleta no existe o es de otro gestor. */
export class BicicletaNoEncontradaError implements DomainError {
  readonly errorMessage = 'No existe la bicicleta';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaNoEncontradaError {
    return new BicicletaNoEncontradaError();
  }
}
