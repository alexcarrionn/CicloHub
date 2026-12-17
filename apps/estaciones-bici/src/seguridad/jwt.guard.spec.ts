import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { ALGORITMO_TOKEN, AUDIENCIA_TOKEN, EMISOR_TOKEN } from '@app/contratos';
import { JwtGuard } from './jwt.guard';
import type { PeticionAutenticada } from './peticion-autenticada';

const SECRETO = 'secreto-solo-para-las-pruebas-unitarias';
const CONTENIDO = {
  sub: '3b241101-e2bb-4255-8caf-4136c566a962',
  rol: 'GESTOR',
  gestorId: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10',
};

function firmar(opciones: JwtSignOptions = {}): string {
  return new JwtService().sign(CONTENIDO, {
    secret: SECRETO,
    algorithm: ALGORITMO_TOKEN,
    issuer: EMISOR_TOKEN,
    audience: AUDIENCIA_TOKEN,
    expiresIn: 60,
    ...opciones,
  });
}

/** Token sin firma (`alg: none`) con un contenido por lo demás correcto. */
function sinFirmar(): string {
  const cabecera = Buffer.from('{"alg":"none","typ":"JWT"}').toString(
    'base64url',
  );
  return `${cabecera}.${firmar().split('.')[1]}.`;
}

function peticionCon(authorization?: string): PeticionAutenticada {
  return { headers: { authorization } } as PeticionAutenticada;
}

// Caja blanca: sin cabecera Bearer, token no válido y token válido.
describe('JwtGuard', () => {
  const guard = new JwtGuard(new JwtService({ secret: SECRETO }));

  const activar = (peticion: PeticionAutenticada) =>
    guard.canActivate({
      switchToHttp: () => ({ getRequest: () => peticion }),
    } as ExecutionContext);

  it('deja pasar y guarda el contenido del token en la petición', async () => {
    const peticion = peticionCon(`Bearer ${firmar()}`);

    const resultado = await activar(peticion);

    expect(resultado).toBe(true);
    expect(peticion.usuario).toMatchObject(CONTENIDO);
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
    const peticion = peticionCon(authorization);

    const resultado = activar(peticion);

    await expect(resultado).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(resultado).rejects.toMatchObject({
      response: { codigo: 'NO_AUTENTICADO' },
    });
    expect(peticion.usuario).toBeUndefined();
  });
});
