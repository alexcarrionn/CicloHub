import { DomainError } from '@app/shared';

/** Campos con datos personales de un usuario. */
export type CampoPersonal =
  'nombre' | 'apellidos' | 'telefono' | 'fechaNacimiento';

/** Falta un dato personal o no tiene un formato válido. */
export class DatoPersonalNoValidoError implements DomainError {
  readonly errorMessage: string;

  /** Se guarda el campo, pero no el valor, que es un dato personal. */
  private constructor(readonly campo: CampoPersonal) {
    this.errorMessage = `El campo ${campo} no es válido`;
  }

  static create(campo: CampoPersonal): DatoPersonalNoValidoError {
    return new DatoPersonalNoValidoError(campo);
  }
}
