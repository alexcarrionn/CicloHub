import { DomainError } from '@app/shared';

/** La bicicleta no está anclada en ninguna estación del gestor. */
export class BicicletaNoAncladaError implements DomainError {
  readonly errorMessage = 'La bicicleta no está anclada en ninguna estación';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaNoAncladaError {
    return new BicicletaNoAncladaError();
  }
}
