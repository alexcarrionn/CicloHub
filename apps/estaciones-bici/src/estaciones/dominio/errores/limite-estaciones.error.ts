import { DomainError } from '@app/shared';

/** El gestor ya tiene todas las estaciones que permite su plan. */
export class LimiteEstacionesError implements DomainError {
  readonly errorMessage = 'Has llegado al máximo de estaciones de tu plan';

  private constructor() {
    /* empty */
  }

  static create(): LimiteEstacionesError {
    return new LimiteEstacionesError();
  }
}
