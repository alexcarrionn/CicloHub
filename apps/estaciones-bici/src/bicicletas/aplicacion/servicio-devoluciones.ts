import { Either } from '@app/shared';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { EstacionDadaDeBajaError } from '../../estaciones/dominio/errores/estacion-dada-de-baja.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaNoAlquiladaError } from '../dominio/errores/bicicleta-no-alquilada.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { DevolucionAnuladaError } from '../dominio/errores/devolucion-anulada.error';

/**
 * Ocupar un anclaje al devolver una bici (E3-72). Lo pide prestamos con el
 * token del usuario: `gestorId` y `usuarioId` salen de él.
 */
export interface SolicitudOcupacion {
  /** Id del intento: `LiberarAnclaje` solo deshace lo que hizo este intento. */
  intentoId: string;
  gestorId: string;
  usuarioId: string;
  bicicletaId: string;
  estacionId: string;
  averiada: boolean;
}

export type ErrorOcupacion =
  | BicicletaNoEncontradaError
  | BicicletaNoAlquiladaError
  | EstacionNoEncontradaError
  | EstacionDadaDeBajaError
  | AnclajeNoDisponibleError
  | DevolucionAnuladaError;

/** Datos de `LiberarAnclaje` que hacen falta para deshacer la devolución. */
export interface LiberarAnclajeRecibido {
  idEvento: string;
  tipo: string;
  intentoId: string;
  bicicletaId: string;
  estacionId: string;
  gestorId: string;
  ocurridoEn: Date;
}

export type ErrorLiberarAnclaje = EstacionNoEncontradaError;

/**
 * APLICADO: la bici vuelve a ALQUILADA. REPETIDO: el evento ya se había
 * procesado. SIN_EFECTO: ese intento no llegó a anclar la bici (queda anulado).
 */
export type ResultadoLiberarAnclaje = 'APLICADO' | 'REPETIDO' | 'SIN_EFECTO';

/** Puerto de las devoluciones en estaciones-bici. */
export abstract class ServicioDevoluciones {
  /**
   * Ancla la bici ALQUILADA en el primer anclaje libre de la estación y la
   * deja DISPONIBLE, o NO_DISPONIBLE si está averiada, y apunta qué intento
   * lo ha hecho. Si ocupa el último hueco guarda también `EstacionLlena`
   * (E3-112). Si la estación ya estaba llena no cambia nada, pero guarda ese
   * mismo evento. Si el intento ya se anuló, lo rechaza.
   */
  abstract ocuparAnclaje(
    solicitud: SolicitudOcupacion,
  ): Promise<Either<ErrorOcupacion, Bicicleta>>;

  /**
   * Compensación de un intento: si ese intento ancló la bici, libera el
   * anclaje, borra su paso del histórico y la bici vuelve a ALQUILADA. Si no
   * llegó a anclarla, deja el intento anulado para rechazarlo si llega tarde.
   */
  abstract liberarAnclaje(
    evento: LiberarAnclajeRecibido,
  ): Promise<Either<ErrorLiberarAnclaje, ResultadoLiberarAnclaje>>;
}
