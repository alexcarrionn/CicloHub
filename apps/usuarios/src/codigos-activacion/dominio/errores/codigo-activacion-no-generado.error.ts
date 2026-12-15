import { DomainError } from '../provisional';

/**
 * No se ha encontrado un código libre tras varios intentos. Con 32^8 códigos
 * posibles es casi imposible, pero el servicio no puede quedarse en un bucle.
 */
export class CodigoActivacionNoGeneradoError implements DomainError {
  readonly errorMessage: string;

  private constructor() {
    this.errorMessage = 'No se ha podido generar un código de activación único';
  }

  static create(): CodigoActivacionNoGeneradoError {
    return new CodigoActivacionNoGeneradoError();
  }
}
