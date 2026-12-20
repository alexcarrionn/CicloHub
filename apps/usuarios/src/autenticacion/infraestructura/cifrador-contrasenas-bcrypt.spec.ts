import * as bcrypt from 'bcryptjs';
import {
  CifradorContrasenasBcrypt,
  COSTE_BCRYPT,
} from './cifrador-contrasenas-bcrypt';

// Se envuelve `compare` para ver con qué hash se llama, pero se ejecuta la
// implementación real.
jest.mock('bcryptjs', () => {
  const real = jest.requireActual<typeof bcrypt>('bcryptjs');
  return {
    ...real,
    compare: jest.fn((texto: string, hash: string) =>
      real.compare(texto, hash),
    ),
  };
});

const CONTRASENA = 'contrasena-de-prueba';

describe('CifradorContrasenasBcrypt', () => {
  const compare = bcrypt.compare as unknown as jest.Mock<
    Promise<boolean>,
    [string, string]
  >;
  const cifrador = new CifradorContrasenasBcrypt();
  let hash: string;

  beforeAll(async () => {
    hash = await bcrypt.hash(CONTRASENA, COSTE_BCRYPT);
  });

  // Solo se borra el historial: `resetAllMocks` quitaría la implementación real.
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('acepta la contraseña que corresponde al hash', async () => {
    expect(await cifrador.comparar(CONTRASENA, hash)).toBe(true);
  });

  it.each([
    ['otra contraseña', 'otra-contrasena'],
    ['la misma con distintas mayúsculas', 'Contrasena-de-prueba'],
    ['una vacía', ''],
  ])('rechaza %s', async (_caso, contrasena) => {
    expect(await cifrador.comparar(contrasena, hash)).toBe(false);
  });

  it('sin hash, rechaza haciendo el mismo trabajo que con uno real', async () => {
    const resultado = await cifrador.comparar(CONTRASENA, null);

    expect(resultado).toBe(false);
    expect(compare).toHaveBeenCalledTimes(1);
    const [, hashUsado] = compare.mock.calls[0];
    expect(bcrypt.getRounds(hashUsado)).toBe(COSTE_BCRYPT);
  });

  it('sin hash, rechaza aunque la comparación coincidiera', async () => {
    compare.mockResolvedValueOnce(true);

    expect(await cifrador.comparar(CONTRASENA, null)).toBe(false);
  });

  describe('cifrar', () => {
    it('devuelve un hash con el coste acordado que corresponde a la contraseña', async () => {
      const cifrada = await cifrador.cifrar(CONTRASENA);

      expect(cifrada).not.toBe(CONTRASENA);
      expect(bcrypt.getRounds(cifrada)).toBe(COSTE_BCRYPT);
      expect(await cifrador.comparar(CONTRASENA, cifrada)).toBe(true);
    });

    it('cifra dos veces la misma contraseña con hashes distintos (sal)', async () => {
      const primera = await cifrador.cifrar(CONTRASENA);
      const segunda = await cifrador.cifrar(CONTRASENA);

      expect(primera).not.toBe(segunda);
    });
  });
});
