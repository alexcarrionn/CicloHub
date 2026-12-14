import { Entity } from './entity';
import { Repository } from './repository';

/**
 * Implementación del repositorio en memoria, con un `Map`. Sirve como doble
 * en las pruebas de los servicios de aplicación, para no depender de una base
 * de datos. Los repositorios concretos pueden extenderla y añadir sus
 * consultas recorriendo `todas()`.
 */
export class RepositorioEnMemoria<
  T extends Entity<unknown>,
> extends Repository<T> {
  private readonly almacen = new Map<string, T>();

  save(entity: T): Promise<void> {
    this.almacen.set(entity.id.value, entity);
    return Promise.resolve();
  }

  findById(id: string): Promise<T | null> {
    return Promise.resolve(this.almacen.get(id) ?? null);
  }

  remove(id: string): Promise<boolean> {
    return Promise.resolve(this.almacen.delete(id));
  }

  /** Todas las entidades guardadas, para las consultas de las subclases. */
  todas(): T[] {
    return [...this.almacen.values()];
  }
}
