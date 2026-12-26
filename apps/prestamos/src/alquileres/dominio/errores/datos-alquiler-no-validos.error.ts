import { DomainError } from '@app/shared';

/** Falta un identificador requerido o la hora de inicio no es válida. */
export class DatosAlquilerNoValidosError implements DomainError {
  readonly errorMessage = 'Los datos del alquiler no son válidos';

  private constructor() {
    /* empty */
  }

  static create(): DatosAlquilerNoValidosError {
    return new DatosAlquilerNoValidosError();
  }
}
