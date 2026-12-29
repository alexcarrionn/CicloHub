import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  ForbiddenException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { crearModeloIdioma } from '../../idioma';
import { ErrorTraslado } from '../dominio/errores/error-traslado';
import { ErrorTrasladoHttpMapper } from './error-traslado-http.mapper';

/**
 * El 403 de `EstacionInscritaGuard` (E3-89) llega sin cuerpo propio. En las
 * rutas de traslados se responde como los demás errores: `NO_INSCRITO` y el
 * mensaje en el idioma del transportista, para que el navegador lo enseñe.
 */
@Catch(ForbiddenException)
export class NoInscritoFilter implements ExceptionFilter {
  catch(_error: ForbiddenException, host: ArgumentsHost): void {
    const contexto = host.switchToHttp();
    const { idioma } = crearModeloIdioma(contexto.getRequest<Request>());
    const excepcion = ErrorTrasladoHttpMapper.aHttp(
      ErrorTraslado.noInscrito(),
      idioma,
    );
    contexto
      .getResponse<Response>()
      .status(excepcion.getStatus())
      .json(excepcion.getResponse());
  }
}
