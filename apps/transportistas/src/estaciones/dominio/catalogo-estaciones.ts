import type { Estacion } from './estacion';

/** Puerto para consultar las estaciones de CicloHub. */
export abstract class CatalogoEstaciones {
  /** Las estaciones activas, ordenadas por nombre. */
  abstract listar(): Promise<Estacion[]>;
}
