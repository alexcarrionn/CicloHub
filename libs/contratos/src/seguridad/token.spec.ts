import { BYTES_MINIMOS_SECRETO, secretoToken } from './token';

// Caja negra: particiones y valores límite de la longitud del secreto.
describe('secretoToken', () => {
  it.each([
    ['justo el mínimo', BYTES_MINIMOS_SECRETO],
    ['uno más del mínimo', BYTES_MINIMOS_SECRETO + 1],
  ])('acepta un secreto con %s de longitud', (_caso, longitud) => {
    const secreto = 'a'.repeat(longitud);

    expect(secretoToken({ JWT_SECRET: secreto })).toBe(secreto);
  });

  it.each([
    ['no está definido', {}],
    ['está vacío', { JWT_SECRET: '' }],
    [
      'tiene uno menos del mínimo',
      { JWT_SECRET: 'a'.repeat(BYTES_MINIMOS_SECRETO - 1) },
    ],
  ])('lanza un error si el secreto %s', (_caso, entorno) => {
    expect(() => secretoToken(entorno)).toThrow('JWT_SECRET');
  });

  it('no muestra el secreto en el mensaje de error', () => {
    expect(() => secretoToken({ JWT_SECRET: 'corto' })).not.toThrow('corto');
  });
});
