import { DomainError } from '../provisional';

/** El texto no tiene el formato de un código de activación. */
export class CodigoActivacionMalFormadoError implements DomainError {
  readonly errorMessage: string;

  private constructor(valor: string) {
    this.errorMessage = `El código de activación "${valor}" no tiene un formato válido`;
  }

  static create(valor: string): CodigoActivacionMalFormadoError {
    return new CodigoActivacionMalFormadoError(valor);
  }
}
