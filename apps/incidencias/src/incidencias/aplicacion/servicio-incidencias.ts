import { Either } from '@app/shared';
import { DatoObligatorioError } from '../dominio/errores/dato-obligatorio.error';
import { DescripcionNoValidaError } from '../dominio/errores/descripcion-no-valida.error';
import { DatosAveria, DatosEstacionSinHueco } from '../dominio/incidencia';

/** Avería que llega de prestamos con el evento `AveriaReportada`. */
export interface AveriaRecibida {
  /** Id del evento de integración: de él sale el id de la incidencia. */
  idEvento: string;
  ocurridoEn: Date;
  datos: DatosAveria;
}

/** Aviso que llega de estaciones-bici con el evento `EstacionLlena`. */
export interface EstacionLlenaRecibida {
  /** Solo identifica el mensaje: el id de la incidencia sale de la estación. */
  idEvento: string;
  ocurridoEn: Date;
  datos: DatosEstacionSinHueco;
}

/**
 * Qué ha pasado con el evento: se ha abierto la incidencia, o ya estaba
 * abierta por un evento anterior.
 */
export type ResultadoRegistro = 'CREADA' | 'YA_REGISTRADA';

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
  ): Promise<Either<ErrorRegistroAveria, ResultadoRegistro>>;

  /**
   * Abre la incidencia de una estación llena. Si la estación ya tiene una, no
   * crea otra y devuelve `YA_REGISTRADA`.
   */
  abstract registrarEstacionLlena(
    aviso: EstacionLlenaRecibida,
  ): Promise<Either<DatoObligatorioError, ResultadoRegistro>>;
}
