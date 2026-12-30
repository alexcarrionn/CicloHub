import type { BiciEnTransitoActividad } from './bici-en-transito-actividad';
import type { Traslado } from './traslado';

/** Actividad local propia de un transportista, filtrada por su identificador. */
export interface ActividadTransportista {
  /** Identificadores de las estaciones de CicloHub en las que está inscrito. */
  readonly estacionesInscritas: readonly string[];
  /** Bicis pendientes de dejar, con la estación y hora de recogida. */
  readonly bicisEnTransito: readonly BiciEnTransitoActividad[];
  readonly traslados: readonly Traslado[];
}
