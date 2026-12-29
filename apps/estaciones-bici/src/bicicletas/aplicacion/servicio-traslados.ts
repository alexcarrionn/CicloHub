import { Either } from '@app/shared';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { BicicletaEnOtraEstacionError } from '../../estaciones/dominio/errores/bicicleta-en-otra-estacion.error';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { EstacionDadaDeBajaError } from '../../estaciones/dominio/errores/estacion-dada-de-baja.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { BicicletaNoEnTransitoError } from '../dominio/errores/bicicleta-no-en-transito.error';
import { PasoPorEstacion } from '../dominio/paso-por-estacion';

/** Una bici de un gestor. El `gestorId` sale siempre del token. */
export interface SolicitudBicicleta {
  gestorId: string;
  bicicletaId: string;
}

/** Recoger una bici de la estación en la que está anclada. */
export interface SolicitudRecogida extends SolicitudBicicleta {
  estacionId: string;
}

/** Entregar una bici en la estación de destino. */
export interface SolicitudEntrega extends SolicitudBicicleta {
  estacionId: string;
  /** Quien entrega la bici. Va en el aviso si la estación queda llena. */
  usuarioId: string;
}

export type ErrorRecogida =
  | BicicletaNoEncontradaError
  | BicicletaNoDisponibleError
  | BicicletaNoAncladaError
  | BicicletaEnOtraEstacionError;

export type ErrorEntrega =
  | BicicletaNoEncontradaError
  | BicicletaNoEnTransitoError
  | EstacionNoEncontradaError
  | AnclajeNoDisponibleError
  | EstacionDadaDeBajaError;

export type ErrorTraslado = ErrorRecogida | ErrorEntrega;

/**
 * Puerto del servicio que lleva bicis de una estación a otra (E3-132). Lo usan
 * el gestor y la app de transportistas (E3-89, E3-91).
 */
export abstract class ServicioTraslados {
  /**
   * La bici DISPONIBLE de la estación indicada pasa a EN_TRANSITO y deja libre
   * su anclaje.
   */
  abstract recoger(
    solicitud: SolicitudRecogida,
  ): Promise<Either<ErrorRecogida, Bicicleta>>;

  /**
   * La bici EN_TRANSITO ocupa un anclaje libre de la estación de destino,
   * vuelve a DISPONIBLE y queda apuntado el paso en su histórico. Si ocupa el
   * último hueco, se avisa con EstacionLlena (E3-112).
   */
  abstract entregar(
    solicitud: SolicitudEntrega,
  ): Promise<Either<ErrorEntrega, Bicicleta>>;

  /** Estaciones por las que ha pasado la bici, desde la del alta hasta la última. */
  abstract historial(
    solicitud: SolicitudBicicleta,
  ): Promise<Either<BicicletaNoEncontradaError, PasoPorEstacion[]>>;
}
