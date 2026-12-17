import { HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { SERVICIOS } from '@app/contratos';
import { responderServicioNoDisponible } from './servicio-no-disponible';

// Caja blanca: la respuesta no ha empezado o ya ha empezado.
describe('responderServicioNoDisponible', () => {
  const responder = responderServicioNoDisponible(SERVICIOS.USUARIOS);
  const peticion = { url: '/sesiones?email=ana@ejemplo.es' } as Request;
  const error = Object.assign(new Error('connect ECONNREFUSED 10.0.0.5:3000'), {
    code: 'ECONNREFUSED',
  });
  let registro: jest.SpiedFunction<Logger['error']>;

  const crearRespuesta = (headersSent: boolean) => {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const destroy = jest.fn();
    const res = { headersSent, status, destroy } as unknown as Response;
    return { res, status, json, destroy };
  };

  beforeEach(() => {
    registro = jest.spyOn(Logger.prototype, 'error').mockReturnValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('responde 502 con el formato común si la respuesta no ha empezado', () => {
    const { res, status, json, destroy } = crearRespuesta(false);

    responder(error, peticion, res);

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_GATEWAY);
    expect(json).toHaveBeenCalledWith({
      codigo: 'SERVICIO_NO_DISPONIBLE',
      mensaje: 'El servicio no está disponible. Inténtalo más tarde',
    });
    expect(destroy).not.toHaveBeenCalled();
  });

  it('corta la conexión si la respuesta ya había empezado', () => {
    const { res, status, destroy } = crearRespuesta(true);

    responder(error, peticion, res);

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(status).not.toHaveBeenCalled();
  });

  it('registra el servicio y el código, sin la dirección ni la URL', () => {
    responder(error, peticion, crearRespuesta(false).res);

    expect(registro).toHaveBeenCalledTimes(1);
    expect(registro).toHaveBeenCalledWith(
      'usuarios no responde (ECONNREFUSED)',
    );
  });
});
