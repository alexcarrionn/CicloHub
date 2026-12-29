import { ErrorTraslado } from './error-traslado';

describe('ErrorTraslado', () => {
  it.each([
    [ErrorTraslado.noInscrito(), 'NO_INSCRITO'],
    [ErrorTraslado.biciNoEncontrada(), 'BICI_NO_ENCONTRADA'],
    [ErrorTraslado.biciNoDisponible(), 'BICI_NO_DISPONIBLE'],
    [ErrorTraslado.biciNoEnTransito(), 'BICI_NO_EN_TRANSITO'],
    [ErrorTraslado.estacionNoEncontrada(), 'ESTACION_NO_ENCONTRADA'],
    [ErrorTraslado.estacionLlena(), 'ESTACION_LLENA'],
    [ErrorTraslado.mismaEstacion(), 'MISMA_ESTACION'],
  ])('%#: lleva el código %s y un mensaje', (error, codigo) => {
    expect(error.codigo).toBe(codigo);
    expect(error.errorMessage).not.toHaveLength(0);
  });
});
