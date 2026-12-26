import { DomainError } from '../../../compartido/dominio/domain-error';

/**
 * El email o la contraseña no son correctos. No dice cuál de los dos falla,
 * para no revelar qué emails están registrados.
 */
export class CredencialesIncorrectasError implements DomainError {
  readonly errorMessage = 'El email o la contraseña no son correctos';

  private constructor() {
    /* empty */
  }

  static create(): CredencialesIncorrectasError {
    return new CredencialesIncorrectasError();
  }
}
