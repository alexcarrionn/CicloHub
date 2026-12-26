import { Either } from '@app/shared';
import { BicicletaNoAlquilableError } from '../dominio/errores/bicicleta-no-alquilable.error';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';

/** Campos del evento que estaciones-bici necesita para aplicar el alquiler. */
export interface BicicletaAlquiladaRecibida {
  idEvento: string;
  tipo: string;
  bicicletaId: string;
  gestorId: string;
  ocurridoEn: Date;
}

export type ErrorAplicarAlquiler =
  | BicicletaNoEncontradaError
  | BicicletaNoAlquilableError
  | BicicletaNoAncladaError;

export type ResultadoAplicarAlquiler = 'APLICADO' | 'REPETIDO';

/** Puerto de aplicación del evento de alquiler producido por prestamos. */
export abstract class ServicioBicicletaAlquilada {
  /**
   * Cambia a ALQUILADA, libera el anclaje y guarda el evento de estado junto
   * con el idempotency marker y el Outbox en una transacción.
   */
  abstract aplicar(
    evento: BicicletaAlquiladaRecibida,
  ): Promise<Either<ErrorAplicarAlquiler, ResultadoAplicarAlquiler>>;
}
