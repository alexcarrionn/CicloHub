import { DomainError } from '@app/shared';

/** Falta un dato sin el que no se puede abrir la incidencia. */
export class DatoObligatorioError implements DomainError {
  readonly errorMessage: string;

  private constructor(readonly campo: string) {
    this.errorMessage = `Falta el dato obligatorio ${campo}`;
  }

  static create(campo: string): DatoObligatorioError {
    return new DatoObligatorioError(campo);
  }
}
