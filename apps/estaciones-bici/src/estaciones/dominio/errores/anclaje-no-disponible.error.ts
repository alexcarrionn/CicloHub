import { DomainError } from '@app/shared';

/** No hay ningún anclaje operativo y libre para dejar la bicicleta. */
export class AnclajeNoDisponibleError implements DomainError {
  readonly errorMessage = 'La estación no tiene huecos disponibles';

  private constructor() {
    /* empty */
  }

  static create(): AnclajeNoDisponibleError {
    return new AnclajeNoDisponibleError();
  }
}
