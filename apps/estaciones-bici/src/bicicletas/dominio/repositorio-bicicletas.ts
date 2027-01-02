import { RepositorioDeGestor } from '@app/shared';
import { Bicicleta } from './bicicleta';

/** Puerto del almacén de bicicletas. */
export abstract class RepositorioBicicletas extends RepositorioDeGestor<Bicicleta> {
  /** Todas las bicicletas del gestor, también las de baja. Vacío si no tiene. */
  abstract findByGestor(gestorId: string): Promise<Bicicleta[]>;

  /**
   * Igual que `findByGestor`, pero hasta que acabe la transacción las demás
   * altas de ese gestor esperan. Evita que dos a la vez cuenten las mismas
   * bicis y pasen del máximo del plan.
   */
  abstract findByGestorParaDarDeAlta(gestorId: string): Promise<Bicicleta[]>;

  /**
   * Igual que `findByIdDeGestor`, pero nadie más puede modificar la bici hasta
   * que acabe la transacción: así no se recoge o entrega dos veces a la vez.
   */
  abstract findByIdDeGestorParaModificar(
    id: string,
    gestorId: string,
  ): Promise<Bicicleta | null>;
}
