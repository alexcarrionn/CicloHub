import { HttpStatus } from '@nestjs/common';
import { UnexpectedError } from '@app/shared';
import { DatoPersonalNoValidoError } from '../../autenticacion/dominio/errores/dato-personal-no-valido.error';
import { EdadMinimaNoAlcanzadaError } from '../../autenticacion/dominio/errores/edad-minima-no-alcanzada.error';
import { EmailNoValidoError } from '../../autenticacion/dominio/errores/email-no-valido.error';
import { EmailYaRegistradoError } from '../../autenticacion/dominio/errores/email-ya-registrado.error';
import { FaltanDatosPersonalesError } from '../../autenticacion/dominio/errores/faltan-datos-personales.error';
import { PoliticaNoAceptadaError } from '../../autenticacion/dominio/errores/politica-no-aceptada.error';
import { CodigoActivacionCaducadoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-caducado.error';
import { CodigoActivacionNoEncontradoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-no-encontrado.error';
import { CodigoActivacionYaUsadoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-ya-usado.error';
import { ContrasenaNoValidaError } from '../../gestores/dominio/errores/contrasena-no-valida.error';
import { ErrorHttpMapper } from './error-http.mapper';

const errorDeCampo = (campo: string, codigo: string) => ({
  codigo: 'VALIDACION',
  errores: [{ campo, codigo }],
});

// Caja negra: una clase de equivalencia por cada error del servicio, y una
// por cada campo personal, porque cada uno tiene su código.
describe('ErrorHttpMapper de activación de cuentas', () => {
  it.each([
    [
      'email no válido',
      EmailNoValidoError.create(),
      HttpStatus.BAD_REQUEST,
      errorDeCampo('email', 'EMAIL_NO_VALIDO'),
    ],
    [
      'teléfono no válido',
      DatoPersonalNoValidoError.create('telefono'),
      HttpStatus.BAD_REQUEST,
      errorDeCampo('telefono', 'TELEFONO_NO_VALIDO'),
    ],
    [
      'fecha de nacimiento no válida',
      DatoPersonalNoValidoError.create('fechaNacimiento'),
      HttpStatus.BAD_REQUEST,
      errorDeCampo('fechaNacimiento', 'FECHA_NACIMIENTO_NO_VALIDA'),
    ],
    [
      'nombre no válido',
      DatoPersonalNoValidoError.create('nombre'),
      HttpStatus.BAD_REQUEST,
      errorDeCampo('nombre', 'VALOR_NO_VALIDO'),
    ],
    [
      'apellidos no válidos',
      DatoPersonalNoValidoError.create('apellidos'),
      HttpStatus.BAD_REQUEST,
      errorDeCampo('apellidos', 'VALOR_NO_VALIDO'),
    ],
    [
      'contraseña no válida',
      ContrasenaNoValidaError.create(),
      HttpStatus.BAD_REQUEST,
      { codigo: 'CONTRASENA_NO_VALIDA' },
    ],
    [
      'política no aceptada',
      PoliticaNoAceptadaError.create(),
      HttpStatus.BAD_REQUEST,
      { codigo: 'POLITICA_NO_ACEPTADA' },
    ],
    [
      'edad mínima no alcanzada',
      EdadMinimaNoAlcanzadaError.create(),
      HttpStatus.BAD_REQUEST,
      { codigo: 'EDAD_MINIMA_NO_ALCANZADA' },
    ],
    [
      'código que no existe',
      CodigoActivacionNoEncontradoError.create(),
      HttpStatus.BAD_REQUEST,
      { codigo: 'CODIGO_NO_VALIDO' },
    ],
    [
      'código ya usado',
      CodigoActivacionYaUsadoError.create(),
      HttpStatus.CONFLICT,
      { codigo: 'CODIGO_YA_USADO' },
    ],
    [
      'código caducado',
      CodigoActivacionCaducadoError.create(),
      HttpStatus.CONFLICT,
      { codigo: 'CODIGO_CADUCADO' },
    ],
    [
      'email ya registrado',
      EmailYaRegistradoError.create(),
      HttpStatus.CONFLICT,
      { codigo: 'EMAIL_YA_REGISTRADO' },
    ],
  ])('%s: responde %s con su código', (_caso, error, estado, cuerpo) => {
    const excepcion = ErrorHttpMapper.aHttp(error);

    expect(excepcion.getStatus()).toBe(estado);
    expect(excepcion.getResponse()).toMatchObject(cuerpo);
  });

  it.each([
    [
      'un error inesperado',
      UnexpectedError.create(new Error('caída de la BD')),
    ],
    [
      'un error que la activación no puede dar',
      FaltanDatosPersonalesError.create(),
    ],
  ])('%s: responde 500 sin detalles internos', (_caso, error) => {
    const excepcion = ErrorHttpMapper.aHttp(error);

    expect(excepcion.getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(excepcion.getResponse()).toEqual({
      codigo: 'ERROR_INTERNO',
      mensaje: 'Se ha producido un error inesperado',
    });
  });
});
