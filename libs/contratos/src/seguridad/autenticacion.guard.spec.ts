import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AutenticacionGuard } from './autenticacion.guard';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
} from './token';
import type { PeticionAutenticada } from './usuario-autenticado';

const SECRETO = 'secreto-solo-para-las-pruebas-unitarias';
const GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';

function contexto(peticion: Partial<PeticionAutenticada>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => peticion }),
  } as unknown as ExecutionContext;
}

describe('AutenticacionGuard', () => {
  const jwt = new JwtService({ secret: SECRETO });
  const guard = new AutenticacionGuard(jwt);

  function firmar(
    contenido: Partial<ContenidoToken> & object,
    opciones: { secreto?: string; emisor?: string; audiencia?: string } = {},
  ): Promise<string> {
    return jwt.signAsync(contenido, {
      secret: opciones.secreto ?? SECRETO,
      algorithm: ALGORITMO_TOKEN,
      issuer: opciones.emisor ?? EMISOR_TOKEN,
      audience: opciones.audiencia ?? AUDIENCIA_TOKEN,
      expiresIn: 60,
    });
  }

  function peticionCon(token: string): Partial<PeticionAutenticada> {
    return { headers: { authorization: `Bearer ${token}` } };
  }

  it('deja pasar un token válido y guarda el usuario en la petición', async () => {
    const peticion = peticionCon(
      await firmar({ sub: 'u-1', rol: 'GESTOR', gestorId: GESTOR_ID }),
    );

    await expect(guard.canActivate(contexto(peticion))).resolves.toBe(true);
    expect(peticion.usuario).toEqual({
      usuarioId: 'u-1',
      rol: 'GESTOR',
      gestorId: GESTOR_ID,
    });
  });

  it('acepta un token de TRANSPORTISTA con su gestor', async () => {
    const peticion = peticionCon(
      await firmar({ sub: 't-1', rol: 'TRANSPORTISTA', gestorId: GESTOR_ID }),
    );

    await expect(guard.canActivate(contexto(peticion))).resolves.toBe(true);
    expect(peticion.usuario).toEqual({
      usuarioId: 't-1',
      rol: 'TRANSPORTISTA',
      gestorId: GESTOR_ID,
    });
  });

  it('un ADMIN no lleva gestor', async () => {
    const peticion = peticionCon(await firmar({ sub: 'a-1', rol: 'ADMIN' }));

    await guard.canActivate(contexto(peticion));

    expect(peticion.usuario?.gestorId).toBeNull();
  });

  // Caja negra: cada forma de token no válido acaba en 401.
  it.each([
    ['sin cabecera Authorization', () => Promise.resolve({ headers: {} })],
    [
      'con otro esquema que no es Bearer',
      () => Promise.resolve({ headers: { authorization: 'Basic abc' } }),
    ],
    [
      'con un token que no es un JWT',
      () => Promise.resolve(peticionCon('no-es-un-jwt')),
    ],
    [
      'firmado con otro secreto',
      async () =>
        peticionCon(
          await firmar(
            { sub: 'u-1', rol: 'GESTOR', gestorId: GESTOR_ID },
            { secreto: 'otro-secreto-de-al-menos-32-bytes!!' },
          ),
        ),
    ],
    [
      'de otro emisor',
      async () =>
        peticionCon(
          await firmar(
            { sub: 'u-1', rol: 'GESTOR', gestorId: GESTOR_ID },
            { emisor: 'otro' },
          ),
        ),
    ],
    [
      'para otra audiencia',
      async () =>
        peticionCon(
          await firmar(
            { sub: 'u-1', rol: 'GESTOR', gestorId: GESTOR_ID },
            { audiencia: 'otra' },
          ),
        ),
    ],
    [
      'con un rol desconocido',
      async () =>
        peticionCon(
          await firmar({
            sub: 'u-1',
            rol: 'SUPERUSUARIO' as ContenidoToken['rol'],
            gestorId: GESTOR_ID,
          }),
        ),
    ],
    [
      'de GESTOR sin gestorId',
      async () => peticionCon(await firmar({ sub: 'u-1', rol: 'GESTOR' })),
    ],
    [
      'de TRANSPORTISTA sin gestorId',
      async () =>
        peticionCon(await firmar({ sub: 't-1', rol: 'TRANSPORTISTA' })),
    ],
  ])('responde 401 %s', async (_caso, crearPeticion) => {
    const peticion = await crearPeticion();

    await expect(
      guard.canActivate(contexto(peticion as Partial<PeticionAutenticada>)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('responde 401 con un token caducado', async () => {
    const token = await jwt.signAsync(
      {
        sub: 'u-1',
        rol: 'GESTOR',
        gestorId: GESTOR_ID,
        exp: Math.floor(Date.now() / 1000) - 10,
      },
      {
        algorithm: ALGORITMO_TOKEN,
        issuer: EMISOR_TOKEN,
        audience: AUDIENCIA_TOKEN,
      },
    );

    await expect(
      guard.canActivate(contexto(peticionCon(token))),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
