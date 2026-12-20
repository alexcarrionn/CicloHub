import { DomainError } from '@app/shared';

/** El plan pedido no es ninguno de los que ofrece CicloHub. */
export class PlanNoValidoError implements DomainError {
  readonly errorMessage =
    'El plan no es válido: tiene que ser BASICO o PREMIUM';

  private constructor() {
    /* empty */
  }

  static create(): PlanNoValidoError {
    return new PlanNoValidoError();
  }
}
