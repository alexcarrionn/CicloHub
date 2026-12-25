import { Alquiler } from './alquiler';

export interface AlquileresDeUsuarioEnPeriodo {
  gestorId: string;
  usuarioId: string;
  desde: Date;
  hasta: Date;
}

/** Puerto de persistencia del agregado Alquiler. */
export abstract class RepositorioAlquileres {
  abstract guardar(alquiler: Alquiler): Promise<void>;

  /**
   * Devuelve alquileres finalizados que empezaron en el periodo y pertenecen
   * al usuario y gestor indicados; los límites cuentan por la hora de inicio.
   */
  abstract findFinalizadosDeUsuarioEnPeriodo(
    consulta: AlquileresDeUsuarioEnPeriodo,
  ): Promise<Alquiler[]>;
}
