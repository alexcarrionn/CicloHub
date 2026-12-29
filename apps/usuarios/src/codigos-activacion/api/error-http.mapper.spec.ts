import {
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { UnexpectedError } from '@app/shared';
import { CodigoActivacionNoEncontradoError } from '../dominio/errores/codigo-activacion-no-encontrado.error';
import { CodigoActivacionNoGeneradoError } from '../dominio/errores/codigo-activacion-no-generado.error';
import { ErrorHttpMapper } from './error-http.mapper';

// Caja blanca: un caso por cada rama del mapper (dos if y el caso por defecto).
describe('ErrorHttpMapper (códigos de activación)', () => {
  it('un código que no existe o es de otro gestor es 404 con su código', () => {
    const error = CodigoActivacionNoEncontradoError.create();

    const http = ErrorHttpMapper.aHttp(error);

    expect(http).toBeInstanceOf(NotFoundException);
    expect(http.getResponse()).toEqual({
      codigo: 'CODIGO_ACTIVACION_NO_ENCONTRADO',
      mensaje: error.errorMessage,
    });
  });

  it('si no se ha podido generar un código libre es 500 con su código', () => {
    const error = CodigoActivacionNoGeneradoError.create();

    const http = ErrorHttpMapper.aHttp(error);

    expect(http).toBeInstanceOf(InternalServerErrorException);
    expect(http.getResponse()).toEqual({
      codigo: 'CODIGO_ACTIVACION_NO_GENERADO',
      mensaje: error.errorMessage,
    });
  });

  it('un error inesperado es 500 sin detalles internos (OWASP A05)', () => {
    const http = ErrorHttpMapper.aHttp(
      UnexpectedError.create(new Error('password authentication failed')),
    );

    expect(http.getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(http.getResponse()).toEqual({
      codigo: 'ERROR_INTERNO',
      mensaje: 'Se ha producido un error inesperado',
    });
    expect(JSON.stringify(http.getResponse())).not.toContain('password');
  });
});
