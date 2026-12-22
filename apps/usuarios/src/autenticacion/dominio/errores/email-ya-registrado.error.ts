import { DomainError } from '@app/shared';

/** Error cuando un usuario utiliza un email que ya está usando otro. */
export class EmailYaRegistradoError implements DomainError {
  readonly errorMessage = 'El email no está disponible';

  private constructor() {
    /* empty */
  }

  static create(): EmailYaRegistradoError {
    return new EmailYaRegistradoError();
  }
}
