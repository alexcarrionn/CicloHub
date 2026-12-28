import { DomainError } from '@app/shared';

/** estaciones-bici no responde o responde con un error no esperado. */
export class EstacionesNoDisponiblesError implements DomainError {
  readonly errorMessage =
    'No se ha podido contactar con el servicio de estaciones';

  private constructor() {
    /* empty */
  }

  static create(): EstacionesNoDisponiblesError {
    return new EstacionesNoDisponiblesError();
  }
}
