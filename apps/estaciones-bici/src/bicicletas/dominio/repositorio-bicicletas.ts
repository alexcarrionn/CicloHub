import { Repository } from '@app/shared';
import { Bicicleta } from './bicicleta';

/** Puerto del almacén de bicicletas. */
export abstract class RepositorioBicicletas extends Repository<Bicicleta> {
  /** Todas las bicicletas del gestor, también las de baja. Vacío si no tiene. */
  abstract findByGestor(gestorId: string): Promise<Bicicleta[]>;

  /**
   * Busca una bicicleta del gestor; devuelve `null` si no existe o es de otro.
   * Todo lo que llega por HTTP usa este método y no `findById`.
   */
  abstract findByIdDeGestor(
    id: string,
    gestorId: string,
  ): Promise<Bicicleta | null>;

  /**
   * Igual que `findByIdDeGestor`, pero nadie más puede modificar la bici hasta
   * que acabe la transacción: así no se recoge o entrega dos veces a la vez.
   */
  abstract findByIdDeGestorParaModificar(
    id: string,
    gestorId: string,
  ): Promise<Bicicleta | null>;
}
