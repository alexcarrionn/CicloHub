import { Either } from '@app/shared';
import { CapacidadNoValidaError } from '../dominio/errores/capacidad-no-valida.error';
import { CoordenadasNoValidasError } from '../dominio/errores/coordenadas-no-validas.error';
import { DireccionNoValidaError } from '../dominio/errores/direccion-no-valida.error';
import { EstacionDuplicadaError } from '../dominio/errores/estacion-duplicada.error';
import { GestorNecesarioError } from '../dominio/errores/gestor-necesario.error';
import { Estacion } from '../dominio/estacion';

/** Datos que envía el gestor para dar de alta una estación, sin validar. */
export interface SolicitudAltaEstacion {
  /** Sale del token, nunca del cuerpo de la petición. */
  gestorId: string;
  nombre: string;
  codigoPostal: string;
  latitud: number;
  longitud: number;
  capacidad: number;
}

/** Errores de negocio con los que puede fallar el alta de una estación. */
export type ErrorAltaEstacion =
  | DireccionNoValidaError
  | CoordenadasNoValidasError
  | CapacidadNoValidaError
  | GestorNecesarioError
  | EstacionDuplicadaError;

/** Puerto del servicio de estaciones. */
export abstract class ServicioEstaciones {
  /** Da de alta una estación del gestor y la devuelve ya guardada. */
  abstract darDeAlta(
    solicitud: SolicitudAltaEstacion,
  ): Promise<Either<ErrorAltaEstacion, Estacion>>;
}
