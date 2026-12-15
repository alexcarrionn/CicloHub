import { JwtService } from '@nestjs/jwt';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
} from '@app/contratos';
import { Rol } from '../dominio/rol';
import { EmisorTokensJwt, SEGUNDOS_VALIDEZ_TOKEN } from './emisor-tokens-jwt';

const SECRETO = 'secreto-solo-para-las-pruebas-unitarias';
const USUARIO_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const AHORA = new Date('2026-12-15T10:00:00.000Z');
const MS_POR_SEGUNDO = 1000;

const USUARIO = {
  usuarioId: USUARIO_ID,
  rol: Rol.USUARIO,
  gestorId: GESTOR_ID,
};

/** Comprueba un token como lo harán la pasarela y los demás servicios. */
function verificar(token: string, secreto = SECRETO): Promise<ContenidoToken> {
  return new JwtService().verifyAsync<ContenidoToken>(token, {
    secret: secreto,
    algorithms: [ALGORITMO_TOKEN],
    issuer: EMISOR_TOKEN,
    audience: AUDIENCIA_TOKEN,
  });
}

describe('EmisorTokensJwt', () => {
  const emisor = new EmisorTokensJwt(new JwtService({ secret: SECRETO }));

  beforeEach(() => {
    jest.useFakeTimers({ now: AHORA, doNotFake: ['nextTick', 'setImmediate'] });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([Rol.USUARIO, Rol.GESTOR])(
    'el token de un %s lleva su id, su rol y su gestor',
    async (rol) => {
      const token = await emisor.emitir({ ...USUARIO, rol });

      expect(await verificar(token)).toMatchObject({
        sub: USUARIO_ID,
        rol,
        gestorId: GESTOR_ID,
      });
    },
  );

  it('el token de un ADMIN no lleva gestor', async () => {
    const token = await emisor.emitir({
      usuarioId: USUARIO_ID,
      rol: Rol.ADMIN,
      gestorId: null,
    });

    const contenido = await verificar(token);

    expect(contenido.rol).toBe('ADMIN');
    expect(contenido).not.toHaveProperty('gestorId');
  });

  it('el token solo lleva los campos previstos, sin datos personales', async () => {
    const contenido = await verificar(await emisor.emitir(USUARIO));

    expect(Object.keys(contenido).sort()).toEqual(
      ['aud', 'exp', 'gestorId', 'iat', 'iss', 'rol', 'sub'].sort(),
    );
  });

  // Caja negra: valores límite de la caducidad.
  it('el token vale hasta un segundo antes de caducar', async () => {
    const token = await emisor.emitir(USUARIO);

    jest.setSystemTime(
      AHORA.getTime() + (SEGUNDOS_VALIDEZ_TOKEN - 1) * MS_POR_SEGUNDO,
    );

    await expect(verificar(token)).resolves.toMatchObject({ sub: USUARIO_ID });
  });

  it('el token deja de valer al cumplirse su plazo', async () => {
    const token = await emisor.emitir(USUARIO);

    jest.setSystemTime(
      AHORA.getTime() + SEGUNDOS_VALIDEZ_TOKEN * MS_POR_SEGUNDO,
    );

    await expect(verificar(token)).rejects.toThrow('jwt expired');
  });

  it('un token manipulado para subir de rol no es válido', async () => {
    const [cabecera, contenido, firma] = (await emisor.emitir(USUARIO)).split(
      '.',
    );
    const original = JSON.parse(
      Buffer.from(contenido, 'base64url').toString(),
    ) as ContenidoToken;
    const manipulado = Buffer.from(
      JSON.stringify({ ...original, rol: 'ADMIN' }),
    ).toString('base64url');

    await expect(
      verificar([cabecera, manipulado, firma].join('.')),
    ).rejects.toThrow('invalid signature');
  });

  it('un token firmado con otro secreto no es válido', async () => {
    const token = await emisor.emitir(USUARIO);

    await expect(
      verificar(token, 'otro-secreto-distinto-para-las-pruebas'),
    ).rejects.toThrow('invalid signature');
  });
});
