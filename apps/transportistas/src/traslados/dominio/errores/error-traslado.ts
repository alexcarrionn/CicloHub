import type { DomainError } from '../../../compartido/dominio/domain-error';

/**
 * Códigos de los errores de un traslado. Son los que recibe el navegador para
 * mostrar el mensaje en su idioma.
 */
export type CodigoErrorTraslado =
  | 'NO_INSCRITO'
  | 'BICI_NO_ENCONTRADA'
  | 'BICI_NO_DISPONIBLE'
  | 'BICI_NO_EN_TRANSITO'
  | 'ESTACION_NO_ENCONTRADA'
  | 'ESTACION_LLENA'
  | 'MISMA_ESTACION';

/**
 * Error de negocio de un traslado. Una sola clase con su código, en vez de
 * una por error, porque todos se tratan igual: se devuelven al navegador.
 */
export class ErrorTraslado implements DomainError {
  private constructor(
    readonly codigo: CodigoErrorTraslado,
    readonly errorMessage: string,
  ) {}

  static noInscrito(): ErrorTraslado {
    return new ErrorTraslado(
      'NO_INSCRITO',
      'El transportista no está inscrito en la estación',
    );
  }

  static biciNoEncontrada(): ErrorTraslado {
    return new ErrorTraslado(
      'BICI_NO_ENCONTRADA',
      'La bici no existe en CicloHub',
    );
  }

  static biciNoDisponible(): ErrorTraslado {
    return new ErrorTraslado(
      'BICI_NO_DISPONIBLE',
      'La bici no está disponible en la estación',
    );
  }

  static biciNoEnTransito(): ErrorTraslado {
    return new ErrorTraslado(
      'BICI_NO_EN_TRANSITO',
      'La bici no está entre las bicis en tránsito del transportista',
    );
  }

  static estacionNoEncontrada(): ErrorTraslado {
    return new ErrorTraslado(
      'ESTACION_NO_ENCONTRADA',
      'La estación no existe en CicloHub',
    );
  }

  static estacionLlena(): ErrorTraslado {
    return new ErrorTraslado('ESTACION_LLENA', 'La estación está llena');
  }

  /** Un traslado lleva la bici a otra estación, no a la que se recogió. */
  static mismaEstacion(): ErrorTraslado {
    return new ErrorTraslado(
      'MISMA_ESTACION',
      'La bici se tiene que dejar en una estación distinta de la de origen',
    );
  }
}
