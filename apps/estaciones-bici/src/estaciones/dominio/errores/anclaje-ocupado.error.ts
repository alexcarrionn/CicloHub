import { DomainError } from '@app/shared';

/** El anclaje tiene una bici anclada y no se puede marcar como averiado. */
export class AnclajeOcupadoError implements DomainError {
  readonly errorMessage = 'Retira antes la bicicleta del anclaje';

  private constructor() {
    /* empty */
  }

  static create(): AnclajeOcupadoError {
    return new AnclajeOcupadoError();
  }
}
