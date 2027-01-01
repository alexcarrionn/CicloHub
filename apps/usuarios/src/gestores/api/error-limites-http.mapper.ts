import {
  HttpException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ErrorCambioLimites } from '../aplicacion/servicio-limites-uso';
import { GestorNoEncontradoError } from '../dominio/errores/gestor-no-encontrado.error';

export class ErrorLimitesHttpMapper {
  static aHttp(error: ErrorCambioLimites): HttpException {
    if (error instanceof GestorNoEncontradoError) {
      return new NotFoundException({
        codigo: 'GESTOR_NO_ENCONTRADO',
        mensaje: error.errorMessage,
      });
    }

    if (error.campo) {
      return new BadRequestException({
        codigo: 'VALIDACION',
        errores: [
          {
            campo: error.campo,
            codigo: 'VALOR_NO_VALIDO',
          },
        ],
      });
    }

    return new BadRequestException({
      codigo: 'VALIDACION',
      mensaje: 'Indica al menos limiteDiarioMinutos o limiteSemanalMinutos',
      errores: [],
    });
  }
}
