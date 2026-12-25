import { DomainError } from '@app/shared';

/** Llega un cambio de estado para una bici que aún no está proyectada. */
export class BicicletaProyeccionNoEncontradaError implements DomainError {
  readonly errorMessage = 'No se encontró la bicicleta en la proyección local';

  private constructor() {
    /* empty */
  }

  static create(): BicicletaProyeccionNoEncontradaError {
    return new BicicletaProyeccionNoEncontradaError();
  }
}
