import { DomainError } from '@app/shared';

/** El usuario ya ha consumido su límite diario de uso. */
export class LimiteUsoDiarioSuperadoError implements DomainError {
  readonly errorMessage = 'Has alcanzado tu límite de uso diario';

  private constructor() {
    /* empty */
  }

  static create(): LimiteUsoDiarioSuperadoError {
    return new LimiteUsoDiarioSuperadoError();
  }
}
