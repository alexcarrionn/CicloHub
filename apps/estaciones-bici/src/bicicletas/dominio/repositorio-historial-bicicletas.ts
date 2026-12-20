import { Repository } from '@app/shared';
import { PasoPorEstacion } from './paso-por-estacion';

/** Puerto del histórico de estaciones por las que ha pasado cada bici. */
export abstract class RepositorioHistorialBicicletas extends Repository<PasoPorEstacion> {
  /**
   * Pasos de una bici del gestor, del más antiguo al más reciente. Vacío si
   * no tiene o si la bici es de otro gestor.
   */
  abstract findByBicicleta(
    bicicletaId: string,
    gestorId: string,
  ): Promise<PasoPorEstacion[]>;
}
