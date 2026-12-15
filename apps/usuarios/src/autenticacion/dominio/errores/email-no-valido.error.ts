import { DomainError } from '@app/shared';

/** El texto no tiene formato de email. */
export class EmailNoValidoError implements DomainError {
  // El mensaje no incluye el email recibido ya que es un dato personal
  readonly errorMessage = 'El email no tiene un formato válido';

  private constructor() {
    /* empty */
  }

  static create(): EmailNoValidoError {
    return new EmailNoValidoError();
  }
}
