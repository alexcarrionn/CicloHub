import { Either } from '@app/shared';
import { DatoObligatorioError } from '../dominio/errores/dato-obligatorio.error';
import { DescripcionNoValidaError } from '../dominio/errores/descripcion-no-valida.error';
import { DatosAveria } from '../dominio/incidencia';

/** Avería que llega de prestamos con el evento `AveriaReportada`. */
export interface AveriaRecibida {
  /** Id del evento de integración: de él sale el id de la incidencia. */
  idEvento: string;
  ocurridoEn: Date;
  datos: DatosAveria;
}

/**
 * Qué ha pasado con la avería: se ha abierto la incidencia, o ya estaba
 * abierta porque el evento había llegado antes.
 */
export type ResultadoRegistroAveria = 'CREADA' | 'YA_REGISTRADA';

/** Errores de negocio con los que puede fallar el registro de una avería. */
export type ErrorRegistroAveria =
  DatoObligatorioError | DescripcionNoValidaError;

/** Puerto del servicio de incidencias (lado de escritura). */
export abstract class ServicioIncidencias {
  /**
   * Abre la incidencia de una avería. Es idempotente: si la misma avería
   * llega dos veces, la segunda no crea nada y devuelve `YA_REGISTRADA`.
   */
  abstract registrarAveria(
    averia: AveriaRecibida,
  ): Promise<Either<ErrorRegistroAveria, ResultadoRegistroAveria>>;
}
