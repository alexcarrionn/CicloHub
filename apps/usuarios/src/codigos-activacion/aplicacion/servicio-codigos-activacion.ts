import { Either, UnexpectedError } from '@app/shared';
import { CodigoActivacion } from '../dominio/codigo-activacion';
import { CodigoActivacionNoEncontradoError } from '../dominio/errores/codigo-activacion-no-encontrado.error';
import { CodigoActivacionNoGeneradoError } from '../dominio/errores/codigo-activacion-no-generado.error';
import { EstadoCodigoActivacion } from '../dominio/estado-codigo-activacion';

/**
 * Un código junto con su estado en el momento de la consulta. El estado no se
 * guarda: se calcula con el reloj del servicio.
 */
export interface CodigoActivacionConEstado {
  codigoActivacion: CodigoActivacion;
  estado: EstadoCodigoActivacion;
}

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
    Either<
      CodigoActivacionNoGeneradoError | UnexpectedError,
      CodigoActivacionConEstado
    >
  >;

  /**
   * Consulta un código del gestor. Si es de otro gestor, responde igual que si
   * no existiera.
   */
  abstract consultar(
    id: string,
    gestorId: string,
  ): Promise<
    Either<
      CodigoActivacionNoEncontradoError | UnexpectedError,
      CodigoActivacionConEstado
    >
  >;
}
