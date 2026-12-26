import { DomainError } from '@app/shared';

/** El usuario ya ha consumido su límite semanal de uso. */
export class LimiteUsoSemanalSuperadoError implements DomainError {
  readonly errorMessage = 'Has alcanzado tu límite de uso semanal';

  private constructor() {
    /* empty */
  }

  static create(): LimiteUsoSemanalSuperadoError {
    return new LimiteUsoSemanalSuperadoError();
  }
}
