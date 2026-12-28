import { Either } from '@app/shared';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { EstacionDadaDeBajaError } from '../../estaciones/dominio/errores/estacion-dada-de-baja.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaNoAlquiladaError } from '../dominio/errores/bicicleta-no-alquilada.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';

/**
 * Ocupar un anclaje al devolver una bici (E3-72). Lo pide prestamos con el
 * token del usuario: `gestorId` y `usuarioId` salen de él.
 */
export interface SolicitudOcupacion {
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
  | AnclajeNoDisponibleError;

/** Datos de `LiberarAnclaje` que hacen falta para deshacer la devolución. */
export interface LiberarAnclajeRecibido {
  idEvento: string;
  tipo: string;
  bicicletaId: string;
  estacionId: string;
  gestorId: string;
  ocurridoEn: Date;
}

export type ErrorLiberarAnclaje =
  BicicletaNoEncontradaError | EstacionNoEncontradaError;

/**
 * APLICADO: la bici vuelve a ALQUILADA. REPETIDO: el evento ya se había
 * procesado. SIN_EFECTO: la bici no estaba anclada en esa estación.
 */
export type ResultadoLiberarAnclaje = 'APLICADO' | 'REPETIDO' | 'SIN_EFECTO';

/** Puerto de las devoluciones en estaciones-bici. */
export abstract class ServicioDevoluciones {
  /**
   * Ancla la bici ALQUILADA en el primer anclaje libre de la estación y la
   * deja DISPONIBLE, o NO_DISPONIBLE si está averiada. Si la estación está
   * llena no cambia nada y guarda el evento `EstacionLlena`.
   */
  abstract ocuparAnclaje(
    solicitud: SolicitudOcupacion,
  ): Promise<Either<ErrorOcupacion, Bicicleta>>;

  /** Compensación: libera el anclaje y la bici vuelve a ALQUILADA. */
  abstract liberarAnclaje(
    evento: LiberarAnclajeRecibido,
  ): Promise<Either<ErrorLiberarAnclaje, ResultadoLiberarAnclaje>>;
}
