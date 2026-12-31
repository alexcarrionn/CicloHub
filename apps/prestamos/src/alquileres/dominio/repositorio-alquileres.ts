import { Either } from '@app/shared';
import { Alquiler } from './alquiler';
import { AlquilerActivoError } from './errores/alquiler-activo.error';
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
  /** Si el usuario tiene un alquiler sin devolver (E3-69). */
  abstract tieneActivo(usuarioId: string, gestorId: string): Promise<boolean>;

  /**
   * Guarda el alquiler. Devuelve error si la bici o el usuario ya tienen otro
   * abierto; los índices parciales de PostgreSQL son la autoridad frente a
   * carreras.
   */
  abstract guardar(
    alquiler: Alquiler,
  ): Promise<Either<BicicletaNoDisponibleError | AlquilerActivoError, void>>;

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
