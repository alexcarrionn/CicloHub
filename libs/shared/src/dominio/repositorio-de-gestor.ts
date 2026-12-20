import { Entity } from './entity';
import { Repository } from './repository';

/**
 * Repositorio de un agregado que pertenece a un gestor. Añade la búsqueda
 * filtrada por gestor, que es la que usa todo lo que llega por HTTP.
 */
export abstract class RepositorioDeGestor<
  T extends Entity<unknown>,
> extends Repository<T> {
  /**
   * Devuelve `null` si no existe y si es de otro gestor, para que el servicio
   * responda con un error 404 sin revelar que existe.
   */
  abstract findByIdDeGestor(id: string, gestorId: string): Promise<T | null>;
}
