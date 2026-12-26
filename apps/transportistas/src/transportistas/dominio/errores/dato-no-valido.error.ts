import { DomainError } from '../../../compartido/dominio/domain-error';

/** Regla que incumple un dato del registro. */
export type CodigoDatoNoValido =
  | 'nombreObligatorio'
  | 'emailObligatorio'
  | 'emailNoValido'
  | 'contrasenaObligatoria'
  | 'contrasenaCorta';

/** Un dato del registro está vacío o no cumple su formato. */
export class DatoNoValidoError implements DomainError {
  // El mensaje no incluye el dato recibido, porque puede ser personal
  readonly errorMessage = 'El dato no es válido';

  private constructor(readonly codigo: CodigoDatoNoValido) {}

  static create(codigo: CodigoDatoNoValido): DatoNoValidoError {
    return new DatoNoValidoError(codigo);
  }
}
