import { DomainError } from '@app/shared';

/** Campos de la solicitud de alta que se validan en el dominio. */
export type CampoSolicitud =
  'nombre' | 'apellidos' | 'organizacion' | 'telefono';

/** Falta un dato de la solicitud de alta o no tiene un formato válido. */
export class DatoSolicitudNoValidoError implements DomainError {
  readonly errorMessage: string;

  /** Se guarda el campo, pero no el valor, que puede ser un dato personal. */
  private constructor(readonly campo: CampoSolicitud) {
    this.errorMessage = `El campo ${campo} no es válido`;
  }

  static create(campo: CampoSolicitud): DatoSolicitudNoValidoError {
    return new DatoSolicitudNoValidoError(campo);
  }
}
