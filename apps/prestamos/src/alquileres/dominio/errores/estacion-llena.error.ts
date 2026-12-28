import { DomainError } from '@app/shared';

/** La estación no tiene ningún anclaje libre: el alquiler sigue abierto con tiempo extra. */
export class EstacionLlenaError implements DomainError {
  readonly errorMessage = 'La estación está llena';

  private constructor() {
    /* empty */
  }

  static create(): EstacionLlenaError {
    return new EstacionLlenaError();
  }
}
