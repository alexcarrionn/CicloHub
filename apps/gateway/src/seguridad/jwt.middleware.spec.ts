import { UnauthorizedException } from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  EMISOR_TOKEN,
  type PeticionAutenticada,
} from '@app/contratos';
import { JwtMiddleware } from './jwt.middleware';

const SECRETO = 'secreto-solo-para-las-pruebas-unitarias';

function firmar(opciones: JwtSignOptions = {}): string {
  return new JwtService().sign(
    { sub: '3b241101-e2bb-4255-8caf-4136c566a962', rol: 'ADMIN' },
    {
      secret: SECRETO,
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: 60,
      ...opciones,
    },
  );
}

/** Token sin firma (`alg: none`) con un contenido por lo demás correcto. */
function sinFirmar(): string {
  const cabecera = Buffer.from('{"alg":"none","typ":"JWT"}').toString(
    'base64url',
  );
  return `${cabecera}.${firmar().split('.')[1]}.`;
}

// Caja blanca: sin cabecera Bearer, token no válido y token válido.
describe('JwtMiddleware', () => {
  const middleware = new JwtMiddleware(new JwtService({ secret: SECRETO }));
  const next = jest.fn();

  const usar = (authorization?: string) =>
    middleware.use(
      { headers: { authorization } } as Request,
      {} as Response,
      next,
    );

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('deja pasar la petición si el token es válido', async () => {
    await usar(`Bearer ${firmar()}`);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });

  it('deja en la petición quién la hace', async () => {
    const authorization = `Bearer ${firmar()}`;
    const peticion = { headers: { authorization } } as PeticionAutenticada;

    await middleware.use(peticion, {} as Response, next);

    expect(peticion.usuario).toEqual({
      usuarioId: '3b241101-e2bb-4255-8caf-4136c566a962',
      rol: 'ADMIN',
      gestorId: null,
    });
  });

  it.each([
    ['falta la cabecera', undefined],
    ['la cabecera no es Bearer', `Basic ${firmar()}`],
    ['el token está vacío', 'Bearer '],
    ['el token no es un JWT', 'Bearer cualquier-cosa'],
    ['el token ha caducado', `Bearer ${firmar({ expiresIn: -1 })}`],
    ['el token no está firmado', `Bearer ${sinFirmar()}`],
    ['el algoritmo es otro', `Bearer ${firmar({ algorithm: 'HS512' })}`],
    ['el emisor es otro', `Bearer ${firmar({ issuer: 'otro' })}`],
    ['la audiencia es otra', `Bearer ${firmar({ audience: 'otra' })}`],
    [
      'el secreto es otro',
      `Bearer ${firmar({ secret: 'otro-secreto-distinto-para-las-pruebas' })}`,
    ],
  ])('rechaza la petición si %s', async (_caso, authorization) => {
    const resultado = usar(authorization);

    await expect(resultado).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(resultado).rejects.toMatchObject({
      response: { codigo: 'NO_AUTENTICADO' },
    });
    expect(next).not.toHaveBeenCalled();
  });
});
