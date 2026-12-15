import { DomainError } from '@app/shared';

/** La cuenta existe, pero todavía no está activada y no puede iniciar sesión. */
export class CuentaNoActivadaError implements DomainError {
  readonly errorMessage = 'La cuenta no está activada';

  private constructor() {
    /* empty */
  }

  static create(): CuentaNoActivadaError {
    return new CuentaNoActivadaError();
  }
}
