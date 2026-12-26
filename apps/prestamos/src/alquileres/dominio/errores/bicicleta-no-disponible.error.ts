import { DomainError } from '@app/shared';

/** La bicicleta existe, pero no puede iniciar un alquiler. */
export class BicicletaNoDisponibleError implements DomainError {
  readonly errorMessage = 'La bicicleta no está disponible';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaNoDisponibleError {
    return new BicicletaNoDisponibleError();
  }
}
