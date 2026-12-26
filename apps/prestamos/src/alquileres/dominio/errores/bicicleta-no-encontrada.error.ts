import { DomainError } from '@app/shared';

/** La bicicleta no existe o pertenece a otro gestor. */
export class BicicletaNoEncontradaError implements DomainError {
  readonly errorMessage = 'No existe la bicicleta';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaNoEncontradaError {
    return new BicicletaNoEncontradaError();
  }
}
