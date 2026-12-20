import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';

export const SOLICITUDES_POR_VENTANA = 5;
export const VENTANA_SOLICITUDES_MS = 60 * 60_000;

/**
 * Limita las solicitudes de alta de gestor de cada IP. El endpoint es público,
 * y sin límite se podría llenar la tabla de solicitudes falsas o probar emails
 * en masa para saber cuáles tienen ya cuenta (el 409 lo revela). Un gestor de
 * verdad pide el alta una vez, así que el límite es mucho más bajo que el del
 * inicio de sesión. Al pasarse responde 429 sin llegar a `usuarios`.
 *
 * Tiene sus propios contadores, separados de los del inicio de sesión. Están
 * en memoria, así que cada réplica lleva los suyos.
 */
@Injectable()
export class LimiteSolicitudesAltaMiddleware implements NestMiddleware {
  private readonly limitador = rateLimit({
    windowMs: VENTANA_SOLICITUDES_MS,
    limit: SOLICITUDES_POR_VENTANA,
    // Cabeceras estándar, con `Retry-After` al pasarse del límite.
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      codigo: 'DEMASIADAS_SOLICITUDES',
      mensaje: 'Demasiadas solicitudes de alta. Vuelve a probar más tarde',
    },
  });

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    await this.limitador(req, res, next);
  }
}
