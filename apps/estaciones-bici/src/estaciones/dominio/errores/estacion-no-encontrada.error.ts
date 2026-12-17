import { DomainError } from '@app/shared';

/** El gestor no tiene una estación con ese id. También si es de otro gestor, para no revelar que existe. */
export class EstacionNoEncontradaError implements DomainError {
  readonly errorMessage = 'No existe la estación';

  private constructor() {
    /* empty */
  }

  static create(): EstacionNoEncontradaError {
    return new EstacionNoEncontradaError();
  }
}
