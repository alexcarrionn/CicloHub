import { DomainError } from '@app/shared';

/** Un usuario con rol USUARIO tiene que tener sus datos personales. */
export class FaltanDatosPersonalesError implements DomainError {
  readonly errorMessage = 'Faltan los datos personales del usuario';

  private constructor() {
    /* empty */
  }

  static create(): FaltanDatosPersonalesError {
    return new FaltanDatosPersonalesError();
  }
}
