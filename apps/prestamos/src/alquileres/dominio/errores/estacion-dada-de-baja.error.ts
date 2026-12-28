import { DomainError } from '@app/shared';

/** No se puede devolver una bici en una estación dada de baja. */
export class EstacionDadaDeBajaError implements DomainError {
  readonly errorMessage = 'La estación está dada de baja';

  private constructor() {
    /* empty */
  }

  static create(): EstacionDadaDeBajaError {
    return new EstacionDadaDeBajaError();
  }
}
