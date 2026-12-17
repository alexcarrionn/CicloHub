import { Either, left, right, ValueObject } from '@app/shared';
import { CapacidadNoValidaError } from './errores/capacidad-no-valida.error';

const CAPACIDAD_MINIMA = 1;
const CAPACIDAD_MAXIMA = 40;

export interface CapacidadProps {
  valor: number;
}

/** Número de anclajes con los que se da de alta una estación. */
export class Capacidad extends ValueObject<CapacidadProps> {
  private constructor(props: CapacidadProps) {
    super(props);
  }

  static create(valor: number): Either<CapacidadNoValidaError, Capacidad> {
    // `isInteger` rechaza los decimales, `NaN` e infinito
    if (
      !Number.isInteger(valor) ||
      valor < CAPACIDAD_MINIMA ||
      valor > CAPACIDAD_MAXIMA
    ) {
      return left(CapacidadNoValidaError.create());
    }

    return right(new Capacidad({ valor }));
  }

  get valor(): number {
    return this.props.valor;
  }
}
