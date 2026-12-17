import { DomainError } from '@app/shared';

/** El modelo está vacío. */
export class ModeloNoValidoError implements DomainError {
  readonly errorMessage = 'El modelo de la bicicleta es obligatorio';

  private constructor() {
    /* empty */
  }

  static create(): ModeloNoValidoError {
    return new ModeloNoValidoError();
  }
}
