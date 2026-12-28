import { DomainError } from '@app/shared';

/** Un alquiler devuelto no se puede volver a devolver. */
export class AlquilerYaFinalizadoError implements DomainError {
  readonly errorMessage = 'El alquiler ya está finalizado';

  private constructor() {
    /* empty */
  }

  static create(): AlquilerYaFinalizadoError {
    return new AlquilerYaFinalizadoError();
  }
}
