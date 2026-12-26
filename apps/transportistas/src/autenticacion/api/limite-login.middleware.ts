import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { crearLimitador } from '../../compartido/api/crear-limitador';

export const INTENTOS_LOGIN_POR_VENTANA = 10;
export const VENTANA_LOGIN_MS = 60_000;

/**
 * Frena a quien prueba contraseñas, con el mismo límite que la pasarela. Esta
 * app no pasa por ella: el navegador le envía el formulario directamente.
 */
@Injectable()
export class LimiteLoginMiddleware implements NestMiddleware {
  private readonly limitador = crearLimitador({
    intentos: INTENTOS_LOGIN_POR_VENTANA,
    ventanaMs: VENTANA_LOGIN_MS,
  });

  async use(
    peticion: Request,
    respuesta: Response,
    siguiente: NextFunction,
  ): Promise<void> {
    await this.limitador(peticion, respuesta, siguiente);
  }
}
