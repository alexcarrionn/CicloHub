import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';

export const INTENTOS_POR_VENTANA = 10;
export const VENTANA_MS = 60_000;

/**
 * Limita las peticiones de inicio de sesión de cada IP, para frenar a quien
 * prueba contraseñas. Al pasarse responde 429 sin llegar a `usuarios`. No
 * bloquea la cuenta: al acabar la ventana se puede volver a intentar.
 *
 * Los contadores están en memoria, así que cada réplica lleva los suyos.
 */
@Injectable()
export class LimiteInicioSesionMiddleware implements NestMiddleware {
  private readonly limitador = rateLimit({
    windowMs: VENTANA_MS,
    limit: INTENTOS_POR_VENTANA,
    // Cabeceras estándar, con `Retry-After` al pasarse del límite.
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      codigo: 'DEMASIADOS_INTENTOS',
      mensaje: 'Demasiados intentos. Espera un minuto y vuelve a probar',
    },
  });

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    await this.limitador(req, res, next);
  }
}
