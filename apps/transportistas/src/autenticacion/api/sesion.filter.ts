import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { crearModeloIdioma } from '../../idioma';

/**
 * Sin sesión, una vista lleva al login. Las peticiones de axios reciben el
 * error en JSON, porque una redirección no cambiaría la página.
 */
@Catch(UnauthorizedException)
export class SesionFilter implements ExceptionFilter {
  catch(_excepcion: UnauthorizedException, host: ArgumentsHost): void {
    const contexto = host.switchToHttp();
    const peticion = contexto.getRequest<Request>();
    const respuesta = contexto.getResponse<Response>();

    if (peticion.method === 'GET') {
      respuesta.redirect(HttpStatus.SEE_OTHER, '/login');
      return;
    }
    respuesta.status(HttpStatus.UNAUTHORIZED).json({
      statusCode: HttpStatus.UNAUTHORIZED,
      message: crearModeloIdioma(peticion).textos.sesionNecesaria,
    });
  }
}
