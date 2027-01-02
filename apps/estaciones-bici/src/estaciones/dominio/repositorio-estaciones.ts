import { RepositorioDeGestor } from '@app/shared';
import { Estacion } from './estacion';

/** Puerto del almacén de estaciones. */
export abstract class RepositorioEstaciones extends RepositorioDeGestor<Estacion> {
  /** Todas las estaciones del gestor, y solo las suyas. Vacío si no tiene. */
  abstract findByGestor(gestorId: string): Promise<Estacion[]>;

  /**
   * Igual que `findByGestor`, pero hasta que acabe la transacción las demás
   * altas de ese gestor esperan. Evita que dos a la vez cuenten las mismas
   * estaciones y pasen del máximo del plan.
   */
  abstract findByGestorParaDarDeAlta(gestorId: string): Promise<Estacion[]>;

  /**
   * Igual que `findByIdDeGestor`, pero nadie más puede modificar la estación
   * hasta que acabe la transacción. Evita que dos altas a la vez elijan el
   * mismo anclaje.
   */
  abstract findByIdDeGestorParaModificar(
    id: string,
    gestorId: string,
  ): Promise<Estacion | null>;

  /**
   * La estación del gestor en la que está anclada la bici, bloqueada como en
   * `findByIdDeGestorParaModificar`. Devuelve `null` si no está anclada en
   * ninguna estación suya (E3-132).
   */
  abstract findByBicicletaParaModificar(
    bicicletaId: string,
    gestorId: string,
  ): Promise<Estacion | null>;
}
