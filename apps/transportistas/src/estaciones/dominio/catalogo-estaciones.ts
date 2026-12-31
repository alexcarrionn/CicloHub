import type { Estacion } from './estacion';
import type { AnclajesEstacion } from './anclajes-estacion';

/** Puerto para consultar las estaciones de CicloHub. */
export abstract class CatalogoEstaciones {
  /** Las estaciones activas, ordenadas por nombre. */
  abstract listar(): Promise<Estacion[]>;

  /** Devuelve los anclajes de una estación del gestor, o `null` si no existe. */
  abstract consultarAnclajes(
    estacionId: string,
  ): Promise<AnclajesEstacion | null>;
}
