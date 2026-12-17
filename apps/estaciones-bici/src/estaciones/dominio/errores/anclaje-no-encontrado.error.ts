import { DomainError } from '@app/shared';

/** La estación no tiene un anclaje con ese número. */
export class AnclajeNoEncontradoError implements DomainError {
  readonly errorMessage = 'No existe el anclaje en esa estación';

  private constructor() {
    /* empty */
  }

  static create(): AnclajeNoEncontradoError {
    return new AnclajeNoEncontradoError();
  }
}
