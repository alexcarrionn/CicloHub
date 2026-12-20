import {
  BadRequestException,
  ConflictException,
  HttpException,
} from '@nestjs/common';
import { errorValidacion } from '@app/contratos';
import { EmailNoValidoError } from '../../autenticacion/dominio/errores/email-no-valido.error';
import type { ErrorSolicitudAlta } from '../aplicacion/servicio-solicitudes-alta';
import { ContrasenaNoValidaError } from '../dominio/errores/contrasena-no-valida.error';
import { DatoSolicitudNoValidoError } from '../dominio/errores/dato-solicitud-no-valido.error';
import { PlanNoValidoError } from '../dominio/errores/plan-no-valido.error';

/** Traduce los errores del dominio a respuestas HTTP con su código. */
export class ErrorHttpMapper {
  static aHttp(error: ErrorSolicitudAlta): HttpException {
    const mensaje = error.errorMessage;

    if (error instanceof EmailNoValidoError) {
      return errorValidacion([{ campo: 'email', codigo: 'EMAIL_NO_VALIDO' }]);
    }
    if (error instanceof DatoSolicitudNoValidoError) {
      return errorValidacion([
        { campo: error.campo, codigo: 'VALOR_NO_VALIDO' },
      ]);
    }
    if (error instanceof PlanNoValidoError) {
      return new BadRequestException({ codigo: 'PLAN_NO_VALIDO', mensaje });
    }
    if (error instanceof ContrasenaNoValidaError) {
      return new BadRequestException({
        codigo: 'CONTRASENA_NO_VALIDA',
        mensaje,
      });
    }
    // Lo que queda es la solicitud duplicada: el email ya está en uso.
    return new ConflictException({ codigo: 'SOLICITUD_DUPLICADA', mensaje });
  }
}
