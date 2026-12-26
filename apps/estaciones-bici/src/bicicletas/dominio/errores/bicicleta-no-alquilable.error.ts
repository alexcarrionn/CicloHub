import { DomainError } from '@app/shared';

/** Solo una bicicleta DISPONIBLE puede pasar a ALQUILADA. */
export class BicicletaNoAlquilableError implements DomainError {
  readonly errorMessage = 'La bicicleta ya no está disponible para alquilarla';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaNoAlquilableError {
    return new BicicletaNoAlquilableError();
  }
}
