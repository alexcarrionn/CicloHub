import { DomainError } from '@app/shared';

/** El gestor del usuario no es coherente con su rol. */
export class GestorDeUsuarioNoValidoError implements DomainError {
  readonly errorMessage = 'El gestor del usuario no es válido para su rol';

  private constructor() {
    /* empty */
  }

  static create(): GestorDeUsuarioNoValidoError {
    return new GestorDeUsuarioNoValidoError();
  }
}
