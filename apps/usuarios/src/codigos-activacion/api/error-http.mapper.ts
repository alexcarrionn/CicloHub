import {
  HttpException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { UnexpectedError } from '@app/shared';
import { CodigoActivacionNoEncontradoError } from '../dominio/errores/codigo-activacion-no-encontrado.error';
import { CodigoActivacionNoGeneradoError } from '../dominio/errores/codigo-activacion-no-generado.error';

/** Errores que pueden llegar al controlador de códigos de activación. */
type ErrorCodigosActivacion =
  | CodigoActivacionNoEncontradoError
  | CodigoActivacionNoGeneradoError
  | UnexpectedError;

/** Traduce los errores del dominio a respuestas HTTP con su código. */
export class ErrorHttpMapper {
  static aHttp(error: ErrorCodigosActivacion): HttpException {
    if (error instanceof CodigoActivacionNoEncontradoError) {
      return new NotFoundException({
        codigo: 'CODIGO_ACTIVACION_NO_ENCONTRADO',
        mensaje: error.errorMessage,
      });
    }
    if (error instanceof CodigoActivacionNoGeneradoError) {
      return new InternalServerErrorException({
        codigo: 'CODIGO_ACTIVACION_NO_GENERADO',
        mensaje: error.errorMessage,
      });
    }
    // UnexpectedError: sin detalles internos en la respuesta.
    return new InternalServerErrorException({
      codigo: 'ERROR_INTERNO',
      mensaje: 'Se ha producido un error inesperado',
    });
  }
}
