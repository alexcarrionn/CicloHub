import { shallowEqual } from 'shallow-equal-object';

/**
 * Valor del dominio: no tiene identidad, es inmutable y dos
 * valores son iguales si tienen las mismas propiedades.
 *
 * Las propiedades se declaran en una interfaz y se congelan al construir. Las
 * reglas de validación van en el método factoría `create(...)` de cada valor.
 */
export abstract class ValueObject<T extends object> {
  protected readonly props: Readonly<T>;

  protected constructor(props: T) {
    this.props = Object.freeze({ ...props });
  }

  equals(vo?: ValueObject<T>): boolean {
    if (vo === null || vo === undefined) {
      return false;
    }
    return shallowEqual(this.props, vo.props);
  }
}
