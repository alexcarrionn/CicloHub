import { Either } from '@app/shared';
import { CoordenadasNoValidasError } from '../dominio/errores/coordenadas-no-validas.error';

import { EstacionCatalogo } from './consulta-estaciones-cercanas';

export interface SolicitudEstacionesCercanas {
  /** Siempre se obtiene de la identidad autenticada. */
  gestorId: string;
  latitud: number;
  longitud: number;
  /** Radio en kilómetros. Si falta, se usa un kilómetro. */
  radioKm?: number;
}

export interface EstacionCercana extends EstacionCatalogo {
  distanciaMetros: number;
  bicicletasDisponibles: number;
}

/** Puerto de consulta de estaciones ordenadas por proximidad. */
export abstract class ServicioEstacionesCercanas {
  abstract buscar(
    solicitud: SolicitudEstacionesCercanas,
  ): Promise<Either<CoordenadasNoValidasError, EstacionCercana[]>>;
}
