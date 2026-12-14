import { DomainError } from '../provisional';

/** El código ha superado su fecha de caducidad y ya no se puede usar. */
export class CodigoActivacionCaducadoError implements DomainError {
  readonly errorMessage: string;

  private constructor() {
    this.errorMessage = 'El código de activación ha caducado';
  }

  static create(): CodigoActivacionCaducadoError {
    return new CodigoActivacionCaducadoError();
  }
}
