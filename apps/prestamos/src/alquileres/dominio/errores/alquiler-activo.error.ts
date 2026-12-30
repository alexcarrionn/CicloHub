import { DomainError } from '@app/shared';

/** El usuario tiene una bici sin devolver y no puede alquilar otra (E3-69). */
export class AlquilerActivoError implements DomainError {
  readonly errorMessage = 'Ya tienes un alquiler activo';

  private constructor() {
    /* empty */
  }

  static create(): AlquilerActivoError {
    return new AlquilerActivoError();
  }
}
