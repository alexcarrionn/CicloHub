import { DomainError } from '@app/shared';

/**
 * No hay un código con ese id entre los del gestor. Se usa también cuando el
 * código es de otro gestor, para no revelar que existe.
 */
export class CodigoActivacionNoEncontradoError implements DomainError {
  readonly errorMessage: string;

  private constructor() {
    this.errorMessage = 'No existe el código de activación';
  }

  static create(): CodigoActivacionNoEncontradoError {
    return new CodigoActivacionNoEncontradoError();
  }
}
