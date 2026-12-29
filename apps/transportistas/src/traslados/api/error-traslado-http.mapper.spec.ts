import { HttpStatus } from '@nestjs/common';
import { ErrorTraslado } from '../dominio/errores/error-traslado';
import { ErrorTrasladoHttpMapper } from './error-traslado-http.mapper';

describe('ErrorTrasladoHttpMapper', () => {
  it.each([
    [ErrorTraslado.noInscrito(), HttpStatus.FORBIDDEN],
    [ErrorTraslado.biciNoEncontrada(), HttpStatus.NOT_FOUND],
    [ErrorTraslado.estacionNoEncontrada(), HttpStatus.NOT_FOUND],
    [ErrorTraslado.biciNoDisponible(), HttpStatus.CONFLICT],
    [ErrorTraslado.biciNoEnTransito(), HttpStatus.CONFLICT],
    [ErrorTraslado.estacionLlena(), HttpStatus.CONFLICT],
  ])('%#: responde %i con el código del error', (error, estado) => {
    const excepcion = ErrorTrasladoHttpMapper.aHttp(error, 'es');

    expect(excepcion.getStatus()).toBe(estado);
    expect(excepcion.getResponse()).toMatchObject({ codigo: error.codigo });
  });

  it('pone el mensaje en el idioma del transportista', () => {
    const error = ErrorTraslado.estacionLlena();

    expect(ErrorTrasladoHttpMapper.aHttp(error, 'es').getResponse()).toEqual({
      codigo: 'ESTACION_LLENA',
      mensaje: 'La estación está llena.',
    });
    expect(ErrorTrasladoHttpMapper.aHttp(error, 'en').getResponse()).toEqual({
      codigo: 'ESTACION_LLENA',
      mensaje: 'The station is full.',
    });
  });
});
