import { DomainError } from '@app/shared';

/** La estación tiene alguna bici anclada y no se puede dar de baja. */
export class EstacionNoVaciaError implements DomainError {
  readonly errorMessage = 'Solo se puede dar de baja una estación vacía';

  private constructor() {
    /* empty */
  }

  static create(): EstacionNoVaciaError {
    return new EstacionNoVaciaError();
  }
}
