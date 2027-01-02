import { DomainError } from '@app/shared';

export class GestorNoEncontradoError implements DomainError {
  readonly errorMessage = 'No existe el gestor';

  private constructor() {
    // Constructor privado para patrón factory
  }

  public static create(): GestorNoEncontradoError {
    return new GestorNoEncontradoError();
  }
}
