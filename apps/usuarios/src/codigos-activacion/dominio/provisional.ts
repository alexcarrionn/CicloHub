/* eslint-disable max-classes-per-file -- piezas provisionales que se quitarán juntas */

/**
 * PROVISIONAL: lo mínimo de `Either` y de los errores de dominio (DFS, sesión
 * 5) para poder escribir esta historia antes de que estén en `main` las clases
 * base de `@app/shared` (E3-137). Cuando se fusionen, este fichero se borra y
 * los imports pasan a `@app/shared`; los nombres son los mismos a propósito.
 */

/** Resultado con error. */
export class Left<L, A> {
  constructor(readonly value: L) {}

  isLeft(): this is Left<L, A> {
    return true;
  }

  isRight(): this is Right<L, A> {
    return false;
  }
}

/** Resultado correcto. */
export class Right<L, A> {
  constructor(readonly value: A) {}

  isLeft(): this is Left<L, A> {
    return false;
  }

  isRight(): this is Right<L, A> {
    return true;
  }
}

export type Either<L, A> = Left<L, A> | Right<L, A>;

export function left<L, A>(error: L): Either<L, A> {
  return new Left<L, A>(error);
}

export function right<L, A>(value: A): Either<L, A> {
  return new Right<L, A>(value);
}

/** Error de negocio que se devuelve en el lado izquierdo de un `Either`. */
export interface DomainError {
  readonly errorMessage: string;
}

/** Fallo inesperado de infraestructura, sin detalles para el cliente. */
export class UnexpectedError implements DomainError {
  readonly errorMessage = 'Se ha producido un error inesperado';

  private constructor(readonly error: unknown) {}

  static create(error: unknown): UnexpectedError {
    return new UnexpectedError(error);
  }
}
