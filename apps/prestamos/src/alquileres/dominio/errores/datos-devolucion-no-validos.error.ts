import { DomainError } from '@app/shared';

/** Falta la estación, la hora de fin es anterior al inicio o la descripción de la avería no es válida. */
export class DatosDevolucionNoValidosError implements DomainError {
  readonly errorMessage = 'Los datos de la devolución no son válidos';

  private constructor() {
    /* empty */
  }

  static create(): DatosDevolucionNoValidosError {
    return new DatosDevolucionNoValidosError();
  }
}
