import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { crearModeloIdioma } from '../../idioma';
import type { ErroresFormulario } from '../../transportistas/api/error-http.mapper';

/**
 * Responde a los formularios con los errores en el idioma del usuario. El
 * dominio solo devuelve códigos: aquí se cambian por su texto.
 */
@Catch(HttpException)
export class ErroresFormularioFilter implements ExceptionFilter {
  catch(excepcion: HttpException, host: ArgumentsHost): void {
    const contexto = host.switchToHttp();
    const { textos } = crearModeloIdioma(contexto.getRequest<Request>());
    const respuesta = contexto.getResponse<Response>();
    const estado = excepcion.getStatus();
    const { errores = {} } = excepcion.getResponse() as {
      errores?: ErroresFormulario;
    };

    respuesta.status(estado).json({
      statusCode: estado,
      message:
        estado === (HttpStatus.SERVICE_UNAVAILABLE as number)
          ? textos.servidorNoDisponible
          : textos.revisaCampos,
      errores: Object.fromEntries(
        Object.entries(errores).map(([campo, codigo]) => [
          campo,
          textos.errores[codigo],
        ]),
      ),
    });
  }
}
