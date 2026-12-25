import { BicicletaAlquilable } from './bicicleta-alquilable';

/** Puerto de lectura de la copia local de bicicletas. */
export abstract class RepositorioBicicletasAlquilables {
  /**
   * Devuelve `null` si no existe o pertenece a otro gestor. Dentro de una
   * transacción, bloquea la fila para ordenar las operaciones por bicicleta.
   */
  abstract findByIdDeGestorParaModificar(
    bicicletaId: string,
    gestorId: string,
  ): Promise<BicicletaAlquilable | null>;
}
