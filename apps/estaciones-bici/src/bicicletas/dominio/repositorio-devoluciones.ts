import { Repository } from '@app/shared';
import { Devolucion } from './devolucion';

/** Puerto de los intentos de devolución (E3-72). */
export abstract class RepositorioDevoluciones extends Repository<Devolucion> {
  /** El intento, si es del gestor. `null` si no existe o es de otro gestor. */
  abstract findByIdDeGestor(
    intentoId: string,
    gestorId: string,
  ): Promise<Devolucion | null>;
}
