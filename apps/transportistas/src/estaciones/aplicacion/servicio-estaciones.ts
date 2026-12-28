import type { Either } from '../../compartido/dominio/either';
import type { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';
import type { ListadoEstaciones } from '../dominio/listado-estaciones';

/** Puerto de entrada: las estaciones del transportista (E3-89). */
export abstract class ServicioEstaciones {
  /** Las estaciones que coinciden con el texto; vacío, todas. */
  abstract listar(
    transportistaId: string,
    texto: string,
  ): Promise<ListadoEstaciones>;

  /** Si ya estaba inscrito, no hace nada. */
  abstract inscribir(
    transportistaId: string,
    estacionId: string,
  ): Promise<Either<EstacionNoEncontradaError, void>>;

  /** Si no estaba inscrito, no hace nada. */
  abstract desinscribir(
    transportistaId: string,
    estacionId: string,
  ): Promise<void>;

  abstract estaInscrito(
    transportistaId: string,
    estacionId: string,
  ): Promise<boolean>;
}
