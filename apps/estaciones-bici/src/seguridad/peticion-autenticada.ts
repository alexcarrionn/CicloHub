import type { Request } from 'express';
import type { ContenidoToken } from '@app/contratos';

/** Petición que ya ha pasado por `JwtGuard`. */
export interface PeticionAutenticada extends Request {
  /** Contenido del token. De aquí sale siempre el `gestorId`. */
  usuario: ContenidoToken;
}
