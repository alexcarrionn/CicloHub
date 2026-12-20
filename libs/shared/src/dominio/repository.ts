import { Entity } from './entity';

/**
 * Puerto genérico de un almacén de agregados. Vive en el dominio y no sabe
 * qué base de datos hay debajo: cada servicio lo implementa en su capa de
 * infraestructura (TypeORM, Mongoose…) con un mapper entre el modelo de
 * dominio y el de persistencia.
 * Cada agregado declara el suyo extendiendo este, con sus consultas propias:
 *
 * ```ts
 * export abstract class RepositorioGestores extends Repository<Gestor> {
 *   abstract findByEmail(email: string): Promise<Gestor | null>;
 * }
 * ```
 *
 * Si el agregado pertenece a un gestor, extiende `RepositorioDeGestor`, que
 * añade la búsqueda filtrada por gestor.
 */
export abstract class Repository<T extends Entity<unknown>> {
  abstract save(entity: T): Promise<void>;

  /** Devuelve `null` si no existe, para que el servicio responda con un error de dominio. */
  abstract findById(id: string): Promise<T | null>;

  /** Devuelve `true` si existía y se ha borrado. */
  abstract remove(id: string): Promise<boolean>;
}
