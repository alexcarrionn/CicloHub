import { DomainError } from '@app/shared';

/** El email o la contraseña no son correctos, sin decir cuál de los dos. */
export class CredencialesNoValidasError implements DomainError {
  // No recibe parámetros ni dice qué ha fallado. Así cumple el criterio del error genérico.
  readonly errorMessage = 'Las credenciales no son válidas';

  private constructor() {
    /* empty */
  }

  static create(): CredencialesNoValidasError {
    return new CredencialesNoValidasError();
  }
}
