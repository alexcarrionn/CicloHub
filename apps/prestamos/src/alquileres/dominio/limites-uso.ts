import { Either, left, right, ValueObject } from '@app/shared';
import { LimitesUsoNoValidosError } from './errores/limites-uso-no-validos.error';

export interface LimitesUsoProps {
  /** Minutos máximos por día natural de Madrid, o `null` si no hay límite. */
  limiteDiarioMinutos: number | null;
  /** Minutos máximos por semana de lunes a domingo, o `null` si no hay límite. */
  limiteSemanalMinutos: number | null;
}

/** Límites que prestamos mantiene como copia local de los del gestor. */
export class LimitesUso extends ValueObject<LimitesUsoProps> {
  private constructor(props: LimitesUsoProps) {
    super(props);
  }

  static create(
    props: LimitesUsoProps,
  ): Either<LimitesUsoNoValidosError, LimitesUso> {
    if (
      !LimitesUso.esLimiteValido(props.limiteDiarioMinutos) ||
      !LimitesUso.esLimiteValido(props.limiteSemanalMinutos)
    ) {
      return left(LimitesUsoNoValidosError.create());
    }
    return right(new LimitesUso(props));
  }

  /** Un gestor recién autorizado aún no ha configurado límites. */
  static sinLimite(): LimitesUso {
    return new LimitesUso({
      limiteDiarioMinutos: null,
      limiteSemanalMinutos: null,
    });
  }

  get limiteDiarioMinutos(): number | null {
    return this.props.limiteDiarioMinutos;
  }

  get limiteSemanalMinutos(): number | null {
    return this.props.limiteSemanalMinutos;
  }

  private static esLimiteValido(limite: number | null): boolean {
    return limite === null || (Number.isInteger(limite) && limite >= 0);
  }
}
