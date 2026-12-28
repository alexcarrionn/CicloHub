import type { SolicitudOcuparAnclaje } from '@app/contratos';
import { Either } from '@app/shared';
import { BicicletaNoDevolvibleError } from '../dominio/errores/bicicleta-no-devolvible.error';
import { EstacionDadaDeBajaError } from '../dominio/errores/estacion-dada-de-baja.error';
import { EstacionLlenaError } from '../dominio/errores/estacion-llena.error';
import { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';
import { EstacionesNoDisponiblesError } from './errores/estaciones-no-disponibles.error';

export type ErrorOcupacionAnclaje =
  | EstacionLlenaError
  | EstacionNoEncontradaError
  | EstacionDadaDeBajaError
  | BicicletaNoDevolvibleError
  | EstacionesNoDisponiblesError;

/**
 * Puerto hacia estaciones-bici para ocupar un anclaje al devolver una bici
 * (E3-72). Es la única llamada síncrona entre servicios que admite
 * `microservicios-eventos.md`: el usuario necesita saber en el momento si la
 * estación está llena.
 */
export abstract class OcupacionAnclajes {
  /**
   * Ancla la bici en un anclaje libre de la estación. `credencial` es el token
   * del usuario: estaciones-bici saca de él el gestor, igual que la pasarela.
   * `EstacionesNoDisponiblesError` significa que no se sabe si se ha aplicado.
   */
  abstract ocupar(
    solicitud: SolicitudOcuparAnclaje,
    credencial: string,
  ): Promise<Either<ErrorOcupacionAnclaje, void>>;
}
