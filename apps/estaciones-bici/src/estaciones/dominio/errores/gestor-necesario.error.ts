import { DomainError } from '@app/shared';

/** Toda estación pertenece a un gestor. */
export class GestorNecesarioError implements DomainError {
  readonly errorMessage = 'La estación necesita el id de su gestor';

  private constructor() {
    /* empty */
  }

  static create(): GestorNecesarioError {
    return new GestorNecesarioError();
  }
}
