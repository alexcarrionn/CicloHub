import { DomainError } from '../../../compartido/dominio/domain-error';
import type { CodigoDatoNoValido } from './dato-no-valido.error';

export type CampoRegistro = 'nombreCompleto' | 'email' | 'contrasena';

export type ErroresPorCampo = Partial<
  Record<CampoRegistro, CodigoDatoNoValido>
>;

/** Reúne el error de cada campo, para poder marcarlos todos a la vez. */
export class RegistroNoValidoError implements DomainError {
  readonly errorMessage = 'Hay datos del registro que no son válidos';

  private constructor(readonly errores: ErroresPorCampo) {}

  static create(errores: ErroresPorCampo): RegistroNoValidoError {
    return new RegistroNoValidoError(errores);
  }
}
