import { DomainError } from '@app/shared';

/** Solo se puede entregar una bicicleta EN_TRANSITO. */
export class BicicletaNoEnTransitoError implements DomainError {
  readonly errorMessage = 'La bicicleta no está en tránsito';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaNoEnTransitoError {
    return new BicicletaNoEnTransitoError();
  }
}
