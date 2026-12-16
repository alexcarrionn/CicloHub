import { Repository } from '@app/shared';
import { Estacion } from './estacion';

/** Puerto del almacén de estaciones. */
export abstract class RepositorioEstaciones extends Repository<Estacion> {
  /** Todas las estaciones del gestor, y solo las suyas. Vacío si no tiene. */
  abstract findByGestor(gestorId: string): Promise<Estacion[]>;
}
