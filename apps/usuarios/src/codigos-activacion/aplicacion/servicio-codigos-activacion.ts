import { Either, UnexpectedError } from '../dominio/provisional';
import { CodigoActivacion } from '../dominio/codigo-activacion';
import { CodigoActivacionNoGeneradoError } from '../dominio/errores/codigo-activacion-no-generado.error';

/** Puerto del servicio de códigos de activación. */
export abstract class ServicioCodigosActivacion {
  /**
   * Genera un código de activación nuevo para el gestor autenticado.
   *
   * @param gestorId el del token del gestor, nunca el del cuerpo de la petición.
   */
  abstract generar(
    gestorId: string,
  ): Promise<
    Either<CodigoActivacionNoGeneradoError | UnexpectedError, CodigoActivacion>
  >;
}
