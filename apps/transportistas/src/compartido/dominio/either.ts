/* eslint-disable max-classes-per-file -- Left y Right son las dos caras del mismo tipo Either y se leen mejor juntas */

/**
 * Copia de `libs/shared`: esta app es un paquete independiente y no la importa.
 *
 * Resultado de una operación que puede fallar con un error de negocio.
 *
 * - `Left` lleva el error (`L`).
 * - `Right` lleva el valor correcto (`A`).
 *
 * A diferencia de una excepción, la firma declara los errores posibles
 * (`Either<BicicletaNoDisponibleError | AlquilerActivoError, Alquiler>`) y
 * obliga a quien llama a comprobar el lado antes de usar el valor:
 *
 * ```ts
 * const resultado = Email.create(texto);
 * if (resultado.isLeft()) return left(resultado.value);
 * const email = resultado.value;
 * ```
 */
export class Left<L, A> {
  readonly value: L;

  constructor(value: L) {
    this.value = value;
  }

  isLeft(): this is Left<L, A> {
    return true;
  }

  isRight(): this is Right<L, A> {
    return false;
  }
}

export class Right<L, A> {
  readonly value: A;

  constructor(value: A) {
    this.value = value;
  }

  isLeft(): this is Left<L, A> {
    return false;
  }

  isRight(): this is Right<L, A> {
    return true;
  }
}

export type Either<L, A> = Left<L, A> | Right<L, A>;

/** Resultado con error. */
export function left<L, A>(error: L): Either<L, A> {
  return new Left<L, A>(error);
}

/** Resultado correcto. */
export function right<L, A>(value: A): Either<L, A> {
  return new Right<L, A>(value);
}
