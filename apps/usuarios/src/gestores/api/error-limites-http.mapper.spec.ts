import { HttpStatus } from '@nestjs/common';
import { GestorNoEncontradoError } from '../dominio/errores/gestor-no-encontrado.error';
import { LimitesUsoNoValidosError } from '../dominio/errores/limites-uso-no-validos.error';
import { ErrorLimitesHttpMapper } from './error-limites-http.mapper';

describe('ErrorLimitesHttpMapper', () => {
  it('traduce GestorNoEncontradoError a 404 GESTOR_NO_ENCONTRADO', () => {
    const error = GestorNoEncontradoError.create();

    const excepcion = ErrorLimitesHttpMapper.aHttp(error);

    expect(excepcion.getStatus()).toBe(HttpStatus.NOT_FOUND);
    expect(excepcion.getResponse()).toEqual({
      codigo: 'GESTOR_NO_ENCONTRADO',
      mensaje: error.errorMessage,
    });
  });

  it.each(['limiteDiarioMinutos', 'limiteSemanalMinutos'] as const)(
    'traduce LimitesUsoNoValidosError con campo %s a 400 VALIDACION con errores[]',
    (campo) => {
      const error = LimitesUsoNoValidosError.create(campo);

      const excepcion = ErrorLimitesHttpMapper.aHttp(error);

      expect(excepcion.getStatus()).toBe(HttpStatus.BAD_REQUEST);
      expect(excepcion.getResponse()).toEqual({
        codigo: 'VALIDACION',
        errores: [
          {
            campo,
            codigo: 'VALOR_NO_VALIDO',
          },
        ],
      });
    },
  );

  it('traduce LimitesUsoNoValidosError sin campo a 400 VALIDACION con mensaje de cuerpo vacío', () => {
    const error = LimitesUsoNoValidosError.create();

    const excepcion = ErrorLimitesHttpMapper.aHttp(error);

    expect(excepcion.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(excepcion.getResponse()).toEqual({
      codigo: 'VALIDACION',
      mensaje: 'Indica al menos limiteDiarioMinutos o limiteSemanalMinutos',
      errores: [],
    });
  });
});
