import { Either } from '@app/shared';
import { Alquiler } from './alquiler';
import { BicicletaNoDisponibleError } from './errores/bicicleta-no-disponible.error';

export interface AlquileresDeUsuarioEnPeriodo {
  gestorId: string;
  usuarioId: string;
  desde: Date;
  hasta: Date;
}

/** Puerto de persistencia del agregado Alquiler. */
export abstract class RepositorioAlquileres {
  /**
   * Guarda el alquiler. Devuelve error si ya existe otro abierto para la bici;
   * el índice parcial de PostgreSQL es la autoridad frente a carreras.
   */
  abstract guardar(
    alquiler: Alquiler,
  ): Promise<Either<BicicletaNoDisponibleError, void>>;

  /**
   * Devuelve alquileres finalizados que empezaron en el periodo y pertenecen
   * al usuario y gestor indicados; los límites cuentan por la hora de inicio.
   */
  abstract findFinalizadosDeUsuarioEnPeriodo(
    consulta: AlquileresDeUsuarioEnPeriodo,
  ): Promise<Alquiler[]>;
}
