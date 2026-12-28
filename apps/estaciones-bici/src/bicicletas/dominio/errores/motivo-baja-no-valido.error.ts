import { DomainError } from '@app/shared';

/** El motivo de la baja está vacío o es demasiado largo. */
export class MotivoBajaNoValidoError implements DomainError {
  readonly errorMessage =
    'El motivo de la baja es obligatorio y tiene 500 caracteres como máximo';

  private constructor() {
    /* empty */
  }

  static create(): MotivoBajaNoValidoError {
    return new MotivoBajaNoValidoError();
  }
}
