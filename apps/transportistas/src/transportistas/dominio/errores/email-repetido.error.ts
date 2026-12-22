import { DomainError } from '../../../compartido/dominio/domain-error';

/** Ya hay un transportista con ese email. */
export class EmailRepetidoError implements DomainError {
  readonly errorMessage = 'El email ya está registrado';

  private constructor() {
    /* empty */
  }

  static create(): EmailRepetidoError {
    return new EmailRepetidoError();
  }
}
