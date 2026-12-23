import { DomainError } from '@app/shared';

/** Un usuario no alcanza la edad mínima para poder darse de alta. */
export class EdadMinimaNoAlcanzadaError implements DomainError {
  readonly errorMessage = 'El usuario no alcanza la edad mínima';

  private constructor() {
    /* empty */
  }

  static create(): EdadMinimaNoAlcanzadaError {
    return new EdadMinimaNoAlcanzadaError();
  }
}
