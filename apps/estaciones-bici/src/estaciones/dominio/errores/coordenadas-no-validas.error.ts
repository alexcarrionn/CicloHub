import { DomainError } from '@app/shared';

/** La latitud o la longitud están fuera de rango. */
export class CoordenadasNoValidasError implements DomainError {
  readonly errorMessage = 'Coordenadas no válidas';

  private constructor() {
    /* empty */
  }

  static create(): CoordenadasNoValidasError {
    return new CoordenadasNoValidasError();
  }
}
