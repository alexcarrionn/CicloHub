import { DomainError } from '@app/shared';

/** estaciones-bici no tiene la bici como alquilada (por ejemplo, ya se ha devuelto). */
export class BicicletaNoDevolvibleError implements DomainError {
  readonly errorMessage = 'La bicicleta no se puede devolver';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaNoDevolvibleError {
    return new BicicletaNoDevolvibleError();
  }
}
