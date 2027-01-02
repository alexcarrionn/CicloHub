import { ValueObject, Either, left, right } from '@app/shared';
import {
  LimitesUsoNoValidosError,
  CampoLimiteUso,
} from './errores/limites-uso-no-validos.error';

export interface LimitesUsoProps {
  limiteDiarioMinutos: number | null;
  limiteSemanalMinutos: number | null;
}

export class LimitesUso extends ValueObject<LimitesUsoProps> {
  private constructor(props: LimitesUsoProps) {
    super(Object.freeze({ ...props }));
  }

  get limiteDiarioMinutos(): number | null {
    return this.props.limiteDiarioMinutos;
  }

  get limiteSemanalMinutos(): number | null {
    return this.props.limiteSemanalMinutos;
  }

  private static validarLimite(
    limite: number | null,
    campo: CampoLimiteUso,
  ): LimitesUsoNoValidosError | null {
    if (limite === null) {
      return null;
    }
    if (!Number.isInteger(limite) || limite < 0) {
      return LimitesUsoNoValidosError.create(campo);
    }
    return null;
  }

  public static create(
    props: LimitesUsoProps,
  ): Either<LimitesUsoNoValidosError, LimitesUso> {
    const errorDiario = LimitesUso.validarLimite(
      props.limiteDiarioMinutos,
      'limiteDiarioMinutos',
    );
    if (errorDiario) {
      return left(errorDiario);
    }

    const errorSemanal = LimitesUso.validarLimite(
      props.limiteSemanalMinutos,
      'limiteSemanalMinutos',
    );
    if (errorSemanal) {
      return left(errorSemanal);
    }

    return right(new LimitesUso(props));
  }

  public static sinLimite(): LimitesUso {
    return new LimitesUso({
      limiteDiarioMinutos: null,
      limiteSemanalMinutos: null,
    });
  }
}
