import { DomainError } from '@app/shared';

/** La estación está dada de baja: no se puede editar ni usar. */
export class EstacionDadaDeBajaError implements DomainError {
  readonly errorMessage = 'La estación está dada de baja';

  private constructor() {
    /* empty */
  }

  static create(): EstacionDadaDeBajaError {
    return new EstacionDadaDeBajaError();
  }
}
