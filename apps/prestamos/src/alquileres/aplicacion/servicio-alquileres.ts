import { Either } from '@app/shared';
import { Alquiler } from '../dominio/alquiler';
import { AlquilerActivoError } from '../dominio/errores/alquiler-activo.error';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { DatosAlquilerNoValidosError } from '../dominio/errores/datos-alquiler-no-validos.error';
import { LimiteUsoDiarioSuperadoError } from '../dominio/errores/limite-uso-diario-superado.error';
import { LimiteUsoSemanalSuperadoError } from '../dominio/errores/limite-uso-semanal-superado.error';

/** Solicitud interna; gestor y usuario se toman de la identidad autenticada. */
export interface SolicitudAlquiler {
  bicicletaId: string;
  usuarioId: string;
  gestorId: string;
}

export type ErrorAlquilar =
  | BicicletaNoEncontradaError
  | BicicletaNoDisponibleError
  | LimiteUsoDiarioSuperadoError
  | LimiteUsoSemanalSuperadoError
  | DatosAlquilerNoValidosError
  | AlquilerActivoError;

/** Puerto de aplicación para iniciar alquileres. */
export abstract class ServicioAlquileres {
  /**
   * Inicia un alquiler si el usuario no tiene otro sin devolver, la bicicleta
   * está disponible y no se ha alcanzado ningún límite de uso.
   */
  abstract alquilar(
    solicitud: SolicitudAlquiler,
  ): Promise<Either<ErrorAlquilar, Alquiler>>;
}
