import { DomainError } from '../provisional';

/** El código ya se usó para dar de alta a un usuario. */
export class CodigoActivacionYaUsadoError implements DomainError {
  readonly errorMessage: string;

  private constructor() {
    this.errorMessage = 'El código de activación ya se ha usado';
  }

  static create(): CodigoActivacionYaUsadoError {
    return new CodigoActivacionYaUsadoError();
  }
}
