import {
  ForbiddenException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import { errorValidacion } from '@app/contratos';
import type { ErrorInicioSesion } from '../aplicacion/servicio-autenticacion';
import { CuentaNoActivadaError } from '../dominio/errores/cuenta-no-activada.error';
import { EmailNoValidoError } from '../dominio/errores/email-no-valido.error';

/** Traduce los errores del dominio a respuestas HTTP con su código. */
export class ErrorHttpMapper {
  static aHttp(error: ErrorInicioSesion): HttpException {
    if (error instanceof EmailNoValidoError) {
      return errorValidacion([{ campo: 'email', codigo: 'EMAIL_NO_VALIDO' }]);
    }
    if (error instanceof CuentaNoActivadaError) {
      return new ForbiddenException({
        codigo: 'CUENTA_NO_ACTIVADA',
        mensaje: error.errorMessage,
      });
    }
    return new UnauthorizedException({
      codigo: 'CREDENCIALES_NO_VALIDAS',
      mensaje: error.errorMessage,
    });
  }
}
