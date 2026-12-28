import { DomainError } from '@app/shared';

/** la bicicleta esta disponible */
export class BicicletaYaDisponibleError implements DomainError {
  readonly errorMessage = 'La bicicleta ya está disponible';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaYaDisponibleError {
    return new BicicletaYaDisponibleError();
  }
}
