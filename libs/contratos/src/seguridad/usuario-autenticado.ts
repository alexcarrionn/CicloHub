import type { Request } from 'express';
import type { RolToken } from './token';

/**
 * Quién hace la petición, sacado del JWT ya comprobado. Los controladores lo
 * reciben con `@UsuarioActual()`; el `gestorId` de una operación sale siempre
 * de aquí, nunca del cuerpo de la petición.
 */
export interface UsuarioAutenticado {
  usuarioId: string;
  rol: RolToken;
  /** `null` solo para el rol ADMIN, que no pertenece a ningún gestor. */
  gestorId: string | null;
}

/** Petición HTTP después de pasar por `AutenticacionGuard`. */
export interface PeticionAutenticada extends Request {
  usuario?: UsuarioAutenticado;
}
