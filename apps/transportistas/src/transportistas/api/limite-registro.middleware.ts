import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { crearLimitador } from '../../compartido/api/crear-limitador';

export const REGISTROS_POR_VENTANA = 10;
export const VENTANA_REGISTRO_MS = 60 * 60_000;

/**
 * Frena a quien prueba emails en masa para saber cuáles tienen cuenta (el 409 lo
 * revela) o crea cuentas para gastar bcrypt. Un transportista se registra una
 * vez, así que la ventana es mucho más larga que la del login.
 */
@Injectable()
export class LimiteRegistroMiddleware implements NestMiddleware {
  private readonly limitador = crearLimitador({
    intentos: REGISTROS_POR_VENTANA,
    ventanaMs: VENTANA_REGISTRO_MS,
  });

  async use(
    peticion: Request,
    respuesta: Response,
    siguiente: NextFunction,
  ): Promise<void> {
    await this.limitador(peticion, respuesta, siguiente);
  }
}
