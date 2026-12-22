import { DomainError } from '@app/shared';

/**
 * Ya hay una incidencia guardada con ese id. Pasa cuando llega dos veces la
 * misma avería: no es un fallo, es la forma de no crearla dos veces.
 */
export class IncidenciaYaRegistradaError implements DomainError {
  readonly errorMessage = 'La incidencia ya estaba registrada';

  private constructor() {
    /* empty */
  }

  static create(): IncidenciaYaRegistradaError {
    return new IncidenciaYaRegistradaError();
  }
}
