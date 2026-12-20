import { DomainError } from '@app/shared';

/** Solo se puede recoger una bicicleta DISPONIBLE. */
export class BicicletaNoDisponibleError implements DomainError {
  readonly errorMessage = 'La bicicleta no está disponible para recogerla';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaNoDisponibleError {
    return new BicicletaNoDisponibleError();
  }
}
