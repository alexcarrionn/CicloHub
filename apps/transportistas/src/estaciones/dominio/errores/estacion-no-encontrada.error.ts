import type { DomainError } from '../../../compartido/dominio/domain-error';

/** La estación no existe, está dada de baja o es de otro gestor. */
export class EstacionNoEncontradaError implements DomainError {
  readonly errorMessage = 'La estación no existe';

  private constructor() {
    /* empty */
  }

  static create(): EstacionNoEncontradaError {
    return new EstacionNoEncontradaError();
  }
}
