import { BicicletaAlquilable } from './bicicleta-alquilable';

/** Puerto de lectura de la copia local de bicicletas. */
export abstract class RepositorioBicicletasAlquilables {
  /** Devuelve `null` si no existe o pertenece a otro gestor. */
  abstract findByIdDeGestor(
    bicicletaId: string,
    gestorId: string,
  ): Promise<BicicletaAlquilable | null>;
}
