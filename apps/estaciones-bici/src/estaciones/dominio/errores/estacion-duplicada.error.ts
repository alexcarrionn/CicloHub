import { DomainError } from '@app/shared';

/** El gestor ya tiene otra estación demasiado cerca de esa ubicación. */
export class EstacionDuplicadaError implements DomainError {
  readonly errorMessage = 'Ya existe una estación en esa ubicación';

  private constructor() {
    /* empty */
  }

  static create(): EstacionDuplicadaError {
    return new EstacionDuplicadaError();
  }
}
