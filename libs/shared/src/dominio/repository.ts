import { Entity } from './entity';

/**
 * Puerto genérico de un almacén de agregados. Vive en el dominio y no sabe
 * qué base de datos hay debajo: cada servicio lo implementa en su capa de
 * infraestructura (TypeORM, Mongoose…) con un mapper entre el modelo de
 * dominio y el de persistencia.
 *
 * Cada agregado declara el suyo extendiendo este, con sus consultas propias:
 *
 * ```ts
 * export abstract class RepositorioBicicletas extends Repository<Bicicleta> {
 *   abstract findByCodigo(gestorId: string, codigo: string): Promise<Bicicleta | null>;
 * }
 * ```
 *
 * Las consultas de datos de un gestor reciben su `gestorId` y filtran por él.
 */
export abstract class Repository<T extends Entity<unknown>> {
  abstract save(entity: T): Promise<void>;

  /** Devuelve `null` si no existe, para que el servicio responda con un error de dominio. */
  abstract findById(id: string): Promise<T | null>;

  /** Devuelve `true` si existía y se ha borrado. */
  abstract remove(id: string): Promise<boolean>;
}
