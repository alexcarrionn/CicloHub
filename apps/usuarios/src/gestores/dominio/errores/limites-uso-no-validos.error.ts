import { DomainError } from '@app/shared';

export type CampoLimiteUso = 'limiteDiarioMinutos' | 'limiteSemanalMinutos';

export class LimitesUsoNoValidosError implements DomainError {
  readonly errorMessage: string;

  private constructor(public readonly campo?: CampoLimiteUso) {
    this.errorMessage = campo
      ? `El campo ${campo} no es válido`
      : 'Los límites de uso no son válidos';
  }

  public static create(campo?: CampoLimiteUso): LimitesUsoNoValidosError {
    return new LimitesUsoNoValidosError(campo);
  }
}
