import { DomainError } from '@app/shared';

/** Un límite de uso no es un entero no negativo ni `null`. */
export class LimitesUsoNoValidosError implements DomainError {
  readonly errorMessage =
    'Los límites de uso deben ser minutos enteros no negativos';

  private constructor() {
    /* empty */
  }

  static create(): LimitesUsoNoValidosError {
    return new LimitesUsoNoValidosError();
  }
}
