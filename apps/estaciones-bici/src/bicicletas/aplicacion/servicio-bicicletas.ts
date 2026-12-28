import { Either } from '@app/shared';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { EstacionDadaDeBajaError } from '../../estaciones/dominio/errores/estacion-dada-de-baja.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { Bicicleta } from '../dominio/bicicleta';
import { GestorNecesarioError } from '../dominio/errores/gestor-necesario.error';
import { LimiteBicicletasError } from '../dominio/errores/limite-bicicletas.error';
import { ModeloNoValidoError } from '../dominio/errores/modelo-no-valido.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { MotivoBajaNoValidoError } from '../dominio/errores/motivo-baja-no-valido.error';
import { BicicletaEnUsoError } from '../dominio/errores/bicicleta-en-uso.error';
import { BicicletaDadaDeBajaError } from '../dominio/errores/bicicleta-dada-de-baja.error';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { BicicletaYaDisponibleError } from '../dominio/errores/bicicleta-ya-disponible.error';

/** Datos que envía el gestor para dar de alta una bicicleta, sin validar. */
export interface SolicitudAltaBicicleta {
  /** Sale del token, nunca del cuerpo de la petición. */
  gestorId: string;
  /** Estación en la que se ancla la bicicleta. */
  estacionId: string;
  modelo: string;
}

/** Solicitud para poder reparar una bicicleta */
export interface SolicitudReparacionBicicleta {
  gestorId: string;
  bicicletaId: string;
}

/** Solicitud de baja de una bicicleta */
export interface SolicitudBajaBicicleta extends SolicitudReparacionBicicleta {
  motivo: string;
}

/** Errores de negocio con los que puede fallar el alta de una bicicleta. */
export type ErrorAltaBicicleta =
  | EstacionNoEncontradaError
  | GestorNecesarioError
  | ModeloNoValidoError
  | LimiteBicicletasError
  | AnclajeNoDisponibleError
  | EstacionDadaDeBajaError;

/** Errores de negocio con los que puede fallar la baja de una bicicleta. */
export type ErrorBajaBicicleta =
  | BicicletaNoEncontradaError
  | MotivoBajaNoValidoError
  | BicicletaEnUsoError
  | BicicletaDadaDeBajaError
  | BicicletaNoAncladaError;

/** Errores de negocio con los que puede fallar la reparación de una bicicleta. */
export type ErrorReparacionBicicleta =
  | BicicletaNoEncontradaError
  | BicicletaEnUsoError
  | BicicletaDadaDeBajaError
  | BicicletaYaDisponibleError
  | BicicletaNoAncladaError;

/** Puerto del servicio de bicicletas. */
export abstract class ServicioBicicletas {
  /**
   * Da de alta una bicicleta del gestor, la ancla en un hueco libre de la
   * estación y la devuelve ya guardada.
   */
  abstract darDeAlta(
    solicitud: SolicitudAltaBicicleta,
  ): Promise<Either<ErrorAltaBicicleta, Bicicleta>>;

  /**
   * Da de baja una bicicleta del gestor, con su fecha y su motivo, y libera su
   * anclaje (E3-111).
   */
  abstract darDeBaja(
    solicitud: SolicitudBajaBicicleta,
  ): Promise<Either<ErrorBajaBicicleta, Bicicleta>>;

  /** La bici NO_DISPONIBLE, anclada en una estación, vuelve a DISPONIBLE (E3-111). */
  abstract marcarReparada(
    solicitud: SolicitudReparacionBicicleta,
  ): Promise<Either<ErrorReparacionBicicleta, Bicicleta>>;
}
