import { DomainError } from '@app/shared';

/** El gestor ya tiene todas las bicicletas que permite su plan. */
export class LimiteBicicletasError implements DomainError {
  readonly errorMessage = 'Has llegado al máximo de bicicletas de tu plan';

  private constructor() {
    /* empty */
  }

  static create(): LimiteBicicletasError {
    return new LimiteBicicletasError();
  }
}
