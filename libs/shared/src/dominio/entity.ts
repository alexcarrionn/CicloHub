import { UniqueEntityID } from './unique-entity-id';

/**
 * Entidad del dominio: tiene identificador y dos entidades
 * son iguales si tienen el mismo, aunque cambien sus propiedades.
 *
 * Las propiedades se declaran en una interfaz `XxxProps` y se guardan en
 * `props`. Las subclases tienen el constructor privado y un método estático
 * `create(...)`; para reconstruir una entidad guardada se le pasa su `id`.
 */
export abstract class Entity<T> {
  readonly id: UniqueEntityID;

  protected readonly props: T;

  protected constructor(props: T, id?: UniqueEntityID) {
    this.id = id ?? UniqueEntityID.create();
    this.props = props;
  }

  equals(object?: Entity<T>): boolean {
    if (object === null || object === undefined) {
      return false;
    }
    if (this === object) {
      return true;
    }
    return this.id.equals(object.id);
  }
}
