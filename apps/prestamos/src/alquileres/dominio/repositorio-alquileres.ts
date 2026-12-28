import { Either } from '@app/shared';
import { Alquiler } from './alquiler';
import { BicicletaNoDisponibleError } from './errores/bicicleta-no-disponible.error';

export interface AlquileresDeUsuarioEnPeriodo {
  gestorId: string;
  usuarioId: string;
  desde: Date;
  hasta: Date;
}

/** Un alquiler concreto de un usuario de un gestor. */
export interface AlquilerDeUsuario {
  alquilerId: string;
  usuarioId: string;
  gestorId: string;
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

  /**
   * El alquiler abierto con ese id del usuario y gestor indicados, bloqueado
   * hasta el final de la transacción para que dos devoluciones no se pisen.
   * `null` si no existe, ya está cerrado o es de otra persona (E3-72).
   */
  abstract findActivoDeUsuarioParaModificar(
    consulta: AlquilerDeUsuario,
  ): Promise<Alquiler | null>;

  /** Guarda los cambios de un alquiler que ya existe (E3-72). */
  abstract actualizar(alquiler: Alquiler): Promise<void>;
}
