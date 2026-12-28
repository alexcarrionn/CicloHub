import { Either } from '@app/shared';
import { Alquiler } from '../dominio/alquiler';
import { AlquilerActivoNoEncontradoError } from '../dominio/errores/alquiler-activo-no-encontrado.error';
import { AlquilerYaFinalizadoError } from '../dominio/errores/alquiler-ya-finalizado.error';
import { DatosDevolucionNoValidosError } from '../dominio/errores/datos-devolucion-no-validos.error';
import { ErrorOcupacionAnclaje } from './ocupacion-anclajes';

/**
 * Devolver una bici (E3-72). Usuario y gestor salen del token; `credencial` es
 * ese mismo token, que se reenvía a estaciones-bici.
 */
export interface SolicitudDevolucion {
  alquilerId: string;
  usuarioId: string;
  gestorId: string;
  estacionId: string;
  /** Solo si el usuario avisa de que la bici está averiada. */
  descripcionAveria?: string;
  credencial: string;
}

export type ErrorDevolver =
  | AlquilerActivoNoEncontradoError
  | AlquilerYaFinalizadoError
  | DatosDevolucionNoValidosError
  | ErrorOcupacionAnclaje;

/** Puerto de aplicación para devolver bicis. */
export abstract class ServicioDevoluciones {
  /**
   * Ancla la bici en la estación y cierra el alquiler. Si la estación está
   * llena, el alquiler sigue abierto con 2 horas extra y se devuelve
   * `EstacionLlenaError`.
   */
  abstract devolver(
    solicitud: SolicitudDevolucion,
  ): Promise<Either<ErrorDevolver, Alquiler>>;
}
