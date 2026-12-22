import { DomainError } from '@app/shared';

/** La descripción de la avería está vacía o es demasiado larga. */
export class DescripcionNoValidaError implements DomainError {
  readonly errorMessage: string;

  private constructor(maximo: number) {
    this.errorMessage = `La descripción es obligatoria y tiene como máximo ${maximo} caracteres`;
  }

  static create(maximo: number): DescripcionNoValidaError {
    return new DescripcionNoValidaError(maximo);
  }
}
