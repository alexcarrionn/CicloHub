import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';

export const ACTIVACIONES_FALLIDAS_POR_VENTANA = 10;
export const VENTANA_ACTIVACIONES_MS = 60 * 60_000;
/**
 * Limita los intentos de activar una cuenta con código desde cada IP (E3-24).
 * El endpoint es público, y sin límite se podrían probar códigos por fuerza
 * bruta hasta dar con uno vigente y crear una cuenta en un gestor ajeno, o
 * probar emails para saber cuáles ya tienen cuenta (el 409 lo revela). Un
 * usuario de verdad activa su cuenta una vez y quizá se equivoca al escribir
 * el código, así que el margen es pequeño. Al pasarse responde 429 sin llegar
 * a `usuarios`.
 *
 *  Solo cuentan los intentos fallidos: quien prueba códigos o emails falla
 * casi siempre, y quien activa de verdad acierta una vez. Así no se bloquea a
 * varias personas que comparten IP, como en una misma wifi.
 *
 * Tiene sus propios contadores, separados de los del inicio de sesión y de las
 * solicitudes de alta. Están en memoria, así que cada réplica lleva los suyos.
 */

@Injectable()
export class LimiteActivacionCuentasMiddleware implements NestMiddleware {
  private readonly limitador = rateLimit({
    windowMs: VENTANA_ACTIVACIONES_MS,
    limit: ACTIVACIONES_FALLIDAS_POR_VENTANA,
    // Las activaciones correctas (estado < 400) no cuentan: así no se bloquea
    // a varias personas que activan su cuenta desde la misma wifi.
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      codigo: 'DEMASIADOS_INTENTOS_ACTIVACION',
      mensaje:
        'Demasiados intentos de activar la cuenta. Vuelve a probar más tarde',
    },
  });

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    await this.limitador(req, res, next);
  }
}
