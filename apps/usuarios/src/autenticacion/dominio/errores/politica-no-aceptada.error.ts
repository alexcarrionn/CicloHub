import { DomainError } from '@app/shared';

/** Política de privacidad no aceptada por el usuario. */
export class PoliticaNoAceptadaError implements DomainError {
  readonly errorMessage = 'Política de privacidad no aceptada';

  private constructor() {
    /* empty */
  }

  static create(): PoliticaNoAceptadaError {
    return new PoliticaNoAceptadaError();
  }
}
