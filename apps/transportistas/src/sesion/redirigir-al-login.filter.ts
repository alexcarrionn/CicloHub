import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';

export const RUTA_LOGIN = '/login';

/**
 * Un guard solo puede dejar pasar o no: no puede redirigir. Por eso el guard
 * lanza 401 y este filtro responde con una redirección al login.
 */
@Catch(UnauthorizedException)
export class RedirigirAlLoginFilter implements ExceptionFilter {
  catch(_excepcion: UnauthorizedException, host: ArgumentsHost): void {
    host.switchToHttp().getResponse<Response>().redirect(RUTA_LOGIN);
  }
}
