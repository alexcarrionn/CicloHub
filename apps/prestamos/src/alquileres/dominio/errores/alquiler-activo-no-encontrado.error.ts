import { DomainError } from '@app/shared';

/** El usuario no tiene ese alquiler abierto: no existe, ya se devolvió o es de otra persona (E3-72). */
export class AlquilerActivoNoEncontradoError implements DomainError {
  readonly errorMessage = 'No tienes ningún alquiler activo';

  private constructor() {
    /* empty */
  }

  static create(): AlquilerActivoNoEncontradoError {
    return new AlquilerActivoNoEncontradoError();
  }
}
