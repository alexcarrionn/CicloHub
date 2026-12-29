import { DomainError } from '@app/shared';

/** La bicicleta está anclada, pero en otra estación que la indicada. */
export class BicicletaEnOtraEstacionError implements DomainError {
  readonly errorMessage = 'La bicicleta no está en esa estación';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaEnOtraEstacionError {
    return new BicicletaEnOtraEstacionError();
  }
}
