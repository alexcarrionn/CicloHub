import { DomainError } from '@app/shared';

/** Solo se devuelve una bicicleta ALQUILADA (E3-72). */
export class BicicletaNoAlquiladaError implements DomainError {
  readonly errorMessage = 'La bicicleta no está alquilada';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaNoAlquiladaError {
    return new BicicletaNoAlquiladaError();
  }
}
