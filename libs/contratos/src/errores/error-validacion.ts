import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import type { ErrorCampoDto } from './error-campo.dto';
import type { ErrorResponseDto } from './error-response.dto';

/** Código general de los errores de validación. */
export const CODIGO_VALIDACION = 'VALIDACION';

/**
 * Código de cada regla de `class-validator`, de más a menos importante: si un
 * campo incumple varias, se informa de la primera.
 */
const CODIGOS_POR_REGLA: [regla: string, codigo: string][] = [
  ['whitelistValidation', 'CAMPO_NO_PERMITIDO'],
  ['isNotEmpty', 'CAMPO_OBLIGATORIO'],
  ['isString', 'TIPO_NO_VALIDO'],
];

const CODIGO_POR_DEFECTO = 'VALOR_NO_VALIDO';

/** Error 400 con los campos que no son válidos. */
export function errorValidacion(errores: ErrorCampoDto[]): BadRequestException {
  const cuerpo: ErrorResponseDto = {
    codigo: CODIGO_VALIDACION,
    mensaje: 'La petición tiene campos no válidos',
    errores,
  };
  return new BadRequestException(cuerpo);
}

function codigoDe({ constraints = {} }: ValidationError): string {
  const encontrado = CODIGOS_POR_REGLA.find(([regla]) => regla in constraints);
  return encontrado?.[1] ?? CODIGO_POR_DEFECTO;
}

/** `ValidationPipe` global de los servicios, con el formato común de error. */
export function crearValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    exceptionFactory: (errores) =>
      errorValidacion(
        errores.map((error) => ({
          campo: error.property,
          codigo: codigoDe(error),
        })),
      ),
  });
}
