import type { Traslado } from './traslado';

/** Actividad local propia de un transportista, filtrada por su identificador. */
export interface ActividadTransportista {
  /** Identificadores de las estaciones de CicloHub en las que está inscrito. */
  readonly estacionesInscritas: readonly string[];
  /** Identificadores de las bicis que ha recogido y todavía no ha dejado. */
  readonly bicisEnTransito: readonly string[];
  readonly traslados: readonly Traslado[];
}
