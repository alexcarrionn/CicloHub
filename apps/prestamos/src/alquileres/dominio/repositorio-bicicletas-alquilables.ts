import { BicicletaAlquilable } from './bicicleta-alquilable';

/** Puerto de lectura de la copia local de bicicletas. */
export abstract class RepositorioBicicletasAlquilables {
  /** Inserta la copia inicial sin reemplazar una proyección ya existente. */
  abstract crearSiNoExiste(bicicleta: BicicletaAlquilable): Promise<void>;

  /** Guarda un cambio de la proyección. */
  abstract guardar(bicicleta: BicicletaAlquilable): Promise<void>;

  /**
   * Devuelve `null` si no existe o pertenece a otro gestor. Dentro de una
   * transacción, bloquea la fila para ordenar las operaciones por bicicleta.
   */
  abstract findByIdDeGestorParaModificar(
    bicicletaId: string,
    gestorId: string,
  ): Promise<BicicletaAlquilable | null>;
}
