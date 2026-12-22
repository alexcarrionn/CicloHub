import { Either } from '@app/shared';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { EstacionDadaDeBajaError } from '../../estaciones/dominio/errores/estacion-dada-de-baja.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { Bicicleta } from '../dominio/bicicleta';
import { GestorNecesarioError } from '../dominio/errores/gestor-necesario.error';
import { LimiteBicicletasError } from '../dominio/errores/limite-bicicletas.error';
import { ModeloNoValidoError } from '../dominio/errores/modelo-no-valido.error';

/** Datos que envía el gestor para dar de alta una bicicleta, sin validar. */
export interface SolicitudAltaBicicleta {
  /** Sale del token, nunca del cuerpo de la petición. */
  gestorId: string;
  /** Estación en la que se ancla la bicicleta. */
  estacionId: string;
  modelo: string;
}

/** Errores de negocio con los que puede fallar el alta de una bicicleta. */
export type ErrorAltaBicicleta =
  | EstacionNoEncontradaError
  | GestorNecesarioError
  | ModeloNoValidoError
  | LimiteBicicletasError
  | AnclajeNoDisponibleError
  | EstacionDadaDeBajaError;

/** Puerto del servicio de bicicletas. */
export abstract class ServicioBicicletas {
  /**
   * Da de alta una bicicleta del gestor, la ancla en un hueco libre de la
   * estación y la devuelve ya guardada.
   */
  abstract darDeAlta(
    solicitud: SolicitudAltaBicicleta,
  ): Promise<Either<ErrorAltaBicicleta, Bicicleta>>;
}
