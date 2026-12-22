import {
  BadRequestException,
  ConflictException,
  HttpException,
  InternalServerErrorException,
} from '@nestjs/common';
import { errorValidacion } from '@app/contratos';
import {
  CampoPersonal,
  DatoPersonalNoValidoError,
} from '../../autenticacion/dominio/errores/dato-personal-no-valido.error';
import { EdadMinimaNoAlcanzadaError } from '../../autenticacion/dominio/errores/edad-minima-no-alcanzada.error';
import { EmailNoValidoError } from '../../autenticacion/dominio/errores/email-no-valido.error';
import { EmailYaRegistradoError } from '../../autenticacion/dominio/errores/email-ya-registrado.error';
import { PoliticaNoAceptadaError } from '../../autenticacion/dominio/errores/politica-no-aceptada.error';
import { CodigoActivacionCaducadoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-caducado.error';
import { CodigoActivacionNoEncontradoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-no-encontrado.error';
import { CodigoActivacionYaUsadoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-ya-usado.error';
import { ContrasenaNoValidaError } from '../../gestores/dominio/errores/contrasena-no-valida.error';
import type { ErrorActivacionCuenta } from '../aplicacion/servicio-activacion-cuentas';

/** Código de cada dato personal mal formado, para que el front lo traduzca. */
const CODIGO_POR_CAMPO: Record<CampoPersonal, string> = {
  nombre: 'VALOR_NO_VALIDO',
  apellidos: 'VALOR_NO_VALIDO',
  telefono: 'TELEFONO_NO_VALIDO',
  // Incluye la fecha futura, que también llega con este campo.
  fechaNacimiento: 'FECHA_NACIMIENTO_NO_VALIDA',
};

/** Traduce los errores de la activación a respuestas HTTP con su código. */
export class ErrorHttpMapper {
  static aHttp(error: ErrorActivacionCuenta): HttpException {
    const mensaje = error.errorMessage;

    // 400: datos que no valen.
    if (error instanceof EmailNoValidoError) {
      return errorValidacion([{ campo: 'email', codigo: 'EMAIL_NO_VALIDO' }]);
    }
    if (error instanceof DatoPersonalNoValidoError) {
      return errorValidacion([
        { campo: error.campo, codigo: CODIGO_POR_CAMPO[error.campo] },
      ]);
    }
    if (error instanceof ContrasenaNoValidaError) {
      return new BadRequestException({
        codigo: 'CONTRASENA_NO_VALIDA',
        mensaje,
      });
    }
    if (error instanceof PoliticaNoAceptadaError) {
      return new BadRequestException({
        codigo: 'POLITICA_NO_ACEPTADA',
        mensaje,
      });
    }
    if (error instanceof EdadMinimaNoAlcanzadaError) {
      return new BadRequestException({
        codigo: 'EDAD_MINIMA_NO_ALCANZADA',
        mensaje,
      });
    }
    // 400 y no 404: el código va en el cuerpo, no en la URL. Mal escrito o
    // inexistente dan la misma respuesta, sin pistas para adivinarlo.
    if (error instanceof CodigoActivacionNoEncontradoError) {
      return new BadRequestException({
        codigo: 'CODIGO_NO_VALIDO',
        mensaje: 'El código de activación no es válido',
      });
    }

    // 409: conflicto con el estado del código o con otra cuenta.
    if (error instanceof CodigoActivacionYaUsadoError) {
      return new ConflictException({ codigo: 'CODIGO_YA_USADO', mensaje });
    }
    if (error instanceof CodigoActivacionCaducadoError) {
      return new ConflictException({ codigo: 'CODIGO_CADUCADO', mensaje });
    }
    if (error instanceof EmailYaRegistradoError) {
      return new ConflictException({ codigo: 'EMAIL_YA_REGISTRADO', mensaje });
    }

    // UnexpectedError, y los errores de Usuario.create que activarConCodigo no
    // puede dar (siempre hay gestor y datos): sin detalles internos.
    return new InternalServerErrorException({
      codigo: 'ERROR_INTERNO',
      mensaje: 'Se ha producido un error inesperado',
    });
  }
}
