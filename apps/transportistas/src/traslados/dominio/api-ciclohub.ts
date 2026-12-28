import type { Either } from '../../compartido/dominio/either';
import type { ErrorTraslado } from './errores/error-traslado';

/**
 * Puerto de la API de CicloHub para mover la bici (E3-132). Los errores de
 * negocio llegan en el `Either`; si la API no responde, se lanza una excepción.
 */
export abstract class ApiCicloHub {
  /** La bici pasa a `EN_TRANSITO` y deja libre su anclaje. */
  abstract recoger(bicicletaId: string): Promise<Either<ErrorTraslado, void>>;

  /** La bici queda anclada en la estación y vuelve a `DISPONIBLE`. */
  abstract entregar(
    bicicletaId: string,
    estacionId: string,
  ): Promise<Either<ErrorTraslado, void>>;
}
