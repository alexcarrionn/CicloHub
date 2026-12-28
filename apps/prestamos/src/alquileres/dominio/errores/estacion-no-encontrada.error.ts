import { DomainError } from '@app/shared';

/** La estación no existe o es de otro gestor. */
export class EstacionNoEncontradaError implements DomainError {
  readonly errorMessage = 'No existe la estación';

  private constructor() {
    /* empty */
  }

  static create(): EstacionNoEncontradaError {
    return new EstacionNoEncontradaError();
  }
}
