import { Either } from '@app/shared';
import { Anclaje } from '../dominio/anclaje';
import { AnclajeNoEncontradoError } from '../dominio/errores/anclaje-no-encontrado.error';
import { AnclajeOcupadoError } from '../dominio/errores/anclaje-ocupado.error';
import { CapacidadNoValidaError } from '../dominio/errores/capacidad-no-valida.error';
import { CoordenadasNoValidasError } from '../dominio/errores/coordenadas-no-validas.error';
import { DireccionNoValidaError } from '../dominio/errores/direccion-no-valida.error';
import { EstacionDadaDeBajaError } from '../dominio/errores/estacion-dada-de-baja.error';
import { EstacionDuplicadaError } from '../dominio/errores/estacion-duplicada.error';
import { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';
import { EstacionNoVaciaError } from '../dominio/errores/estacion-no-vacia.error';
import { GestorNecesarioError } from '../dominio/errores/gestor-necesario.error';
import { LimiteEstacionesError } from '../dominio/errores/limite-estaciones.error';
import { Estacion } from '../dominio/estacion';
import { EstadoAnclaje } from '../dominio/estado-anclaje';

/** Datos que envía el gestor para dar de alta una estación, sin validar. */
export interface SolicitudAltaEstacion {
  /** Sale del token, nunca del cuerpo de la petición. */
  gestorId: string;
  nombre: string;
  codigoPostal: string;
  latitud: number;
  longitud: number;
  capacidad: number;
}

/** Errores de negocio con los que puede fallar el alta de una estación. */
export type ErrorAltaEstacion =
  | DireccionNoValidaError
  | CoordenadasNoValidasError
  | CapacidadNoValidaError
  | GestorNecesarioError
  | EstacionDuplicadaError
  | LimiteEstacionesError;

/** Cambio de estado de un anclaje que pide un gestor (E3-110). */
export interface SolicitudCambioEstadoAnclaje {
  /** Sale del token, nunca del cuerpo de la petición. */
  gestorId: string;
  estacionId: string;
  numero: number;
  estado: EstadoAnclaje;
}

/** Errores de negocio con los que puede fallar el cambio de estado. */
export type ErrorCambioEstadoAnclaje =
  EstacionNoEncontradaError | AnclajeNoEncontradoError | AnclajeOcupadoError;

/**
 * Cambios que pide un gestor en una de sus estaciones (E3-109). Lo que no
 * venga se queda como está. La capacidad no se edita.
 */
export interface SolicitudEdicionEstacion {
  /** Sale del token, nunca del cuerpo de la petición. */
  gestorId: string;
  estacionId: string;
  nombre?: string;
  codigoPostal?: string;
  latitud?: number;
  longitud?: number;
}

/** Errores de negocio con los que puede fallar la edición. */
export type ErrorEdicionEstacion =
  | EstacionNoEncontradaError
  | DireccionNoValidaError
  | CoordenadasNoValidasError
  | EstacionDadaDeBajaError
  | EstacionDuplicadaError;

/** Errores de negocio con los que puede fallar la baja. */
export type ErrorBajaEstacion =
  EstacionNoEncontradaError | EstacionDadaDeBajaError | EstacionNoVaciaError;

/** Cualquier error de negocio del servicio de estaciones. */
export type ErrorEstaciones =
  | ErrorAltaEstacion
  | ErrorCambioEstadoAnclaje
  | ErrorEdicionEstacion
  | ErrorBajaEstacion;

/** Puerto del servicio de estaciones. */
export abstract class ServicioEstaciones {
  /** Da de alta una estación del gestor y la devuelve ya guardada. */
  abstract darDeAlta(
    solicitud: SolicitudAltaEstacion,
  ): Promise<Either<ErrorAltaEstacion, Estacion>>;

  /**
   * Estaciones ACTIVA del gestor, ordenadas por nombre (E3-89). Vacío si no
   * tiene ninguna.
   */
  abstract listar(gestorId: string): Promise<Estacion[]>;

  /**
   * Estación del gestor con sus anclajes (E3-110). Si es de otro gestor,
   * responde igual que si no existiera.
   */
  abstract consultarAnclajes(
    estacionId: string,
    gestorId: string,
  ): Promise<Either<EstacionNoEncontradaError, Estacion>>;

  /** Marca un anclaje de una estación del gestor como OPERATIVO o AVERIADO. */
  abstract cambiarEstadoAnclaje(
    solicitud: SolicitudCambioEstadoAnclaje,
  ): Promise<Either<ErrorCambioEstadoAnclaje, Anclaje>>;

  /**
   * Cambia la dirección o las coordenadas de una estación del gestor y la
   * devuelve ya guardada (E3-109).
   */
  abstract editar(
    solicitud: SolicitudEdicionEstacion,
  ): Promise<Either<ErrorEdicionEstacion, Estacion>>;

  /**
   * Da de baja una estación vacía del gestor y la devuelve ya guardada, con
   * estado BAJA (E3-109).
   */
  abstract darDeBaja(
    estacionId: string,
    gestorId: string,
  ): Promise<Either<ErrorBajaEstacion, Estacion>>;
}
