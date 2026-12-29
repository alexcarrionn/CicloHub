import type { Either } from '../../compartido/dominio/either';
import type { BiciEnTransito } from '../dominio/bici-en-transito';
import type { ErrorTraslado } from '../dominio/errores/error-traslado';

/** Qué bici mueve qué transportista y en qué estación. */
export interface SolicitudTraslado {
  readonly transportistaId: string;
  readonly estacionId: string;
  readonly bicicletaId: string;
}

/** Puerto del caso de uso «Trasladar una bici» (E3-91). */
export abstract class ServicioTraslados {
  /** Recoge una bici de la estación. Devuelve las bicis en tránsito. */
  abstract recoger(
    solicitud: SolicitudTraslado,
  ): Promise<Either<ErrorTraslado, BiciEnTransito[]>>;

  /** Deja una bici en tránsito en la estación. Devuelve las que quedan. */
  abstract dejar(
    solicitud: SolicitudTraslado,
  ): Promise<Either<ErrorTraslado, BiciEnTransito[]>>;
}
