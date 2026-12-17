import { DomainError } from '@app/shared';

/** La capacidad no es un número entero o está fuera de los límites. */
export class CapacidadNoValidaError implements DomainError {
  readonly errorMessage = 'La capacidad debe ser un número entero entre 1 y 40';

  private constructor() {
    /* empty */
  }

  static create(): CapacidadNoValidaError {
    return new CapacidadNoValidaError();
  }
}
