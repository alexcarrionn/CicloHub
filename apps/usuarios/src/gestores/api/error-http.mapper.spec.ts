import { HttpStatus } from '@nestjs/common';
import { EmailNoValidoError } from '../../autenticacion/dominio/errores/email-no-valido.error';
import { ContrasenaNoValidaError } from '../dominio/errores/contrasena-no-valida.error';
import { DatoSolicitudNoValidoError } from '../dominio/errores/dato-solicitud-no-valido.error';
import { PlanNoValidoError } from '../dominio/errores/plan-no-valido.error';
import { SolicitudDuplicadaError } from '../dominio/errores/solicitud-duplicada.error';
import { ErrorHttpMapper } from './error-http.mapper';

// Caja negra: una clase de equivalencia por cada error del servicio.
describe('ErrorHttpMapper de solicitudes de alta', () => {
  it.each([
    [
      'email no válido',
      EmailNoValidoError.create(),
      HttpStatus.BAD_REQUEST,
      {
        codigo: 'VALIDACION',
        errores: [{ campo: 'email', codigo: 'EMAIL_NO_VALIDO' }],
      },
    ],
    [
      'dato de la solicitud no válido',
      DatoSolicitudNoValidoError.create('telefono'),
      HttpStatus.BAD_REQUEST,
      {
        codigo: 'VALIDACION',
        errores: [{ campo: 'telefono', codigo: 'VALOR_NO_VALIDO' }],
      },
    ],
    [
      'plan no válido',
      PlanNoValidoError.create(),
      HttpStatus.BAD_REQUEST,
      { codigo: 'PLAN_NO_VALIDO' },
    ],
    [
      'contraseña no válida',
      ContrasenaNoValidaError.create(),
      HttpStatus.BAD_REQUEST,
      { codigo: 'CONTRASENA_NO_VALIDA' },
    ],
    [
      'solicitud duplicada',
      SolicitudDuplicadaError.create(),
      HttpStatus.CONFLICT,
      { codigo: 'SOLICITUD_DUPLICADA' },
    ],
  ])('%s: responde %s con su código', (_caso, error, estado, cuerpo) => {
    const excepcion = ErrorHttpMapper.aHttp(error);

    expect(excepcion.getStatus()).toBe(estado);
    expect(excepcion.getResponse()).toMatchObject(cuerpo);
  });
});
