import type { Traslado } from './traslado';

/** Lo que ha hecho un transportista, tal como lo guarda la app de transportistas. */
export interface ActividadTransportista {
  /** Identificadores de las estaciones de CicloHub en las que está inscrito. */
  readonly estacionesInscritas: readonly string[];
  /** Identificadores de las bicis que ha recogido y todavía no ha dejado. */
  readonly bicisEnTransito: readonly string[];
  readonly traslados: readonly Traslado[];
}
