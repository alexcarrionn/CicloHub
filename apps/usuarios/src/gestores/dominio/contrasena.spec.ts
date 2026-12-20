import { Contrasena, LONGITUD_MINIMA_CONTRASENA } from './contrasena';
import { ContrasenaNoValidaError } from './errores/contrasena-no-valida.error';

describe('Contrasena', () => {
  // Caja negra: valores límite de la longitud mínima (8 caracteres).
  describe('create: valores límite', () => {
    it.each([
      ['vacía', 0, false],
      ['7 caracteres', LONGITUD_MINIMA_CONTRASENA - 1, false],
      ['8 caracteres', LONGITUD_MINIMA_CONTRASENA, true],
      ['9 caracteres', LONGITUD_MINIMA_CONTRASENA + 1, true],
    ])('%s: %s', (_caso, longitud, valida) => {
      const resultado = Contrasena.create('a'.repeat(longitud));

      expect(resultado.isRight()).toBe(valida);
    });
  });

  it('devuelve el error de contraseña no válida si es corta', () => {
    const resultado = Contrasena.create('corta');

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(ContrasenaNoValidaError);
  });

  it('cuenta los espacios como caracteres y no los quita', () => {
    const resultado = Contrasena.create('  abc   ');

    expect(resultado.isRight()).toBe(true);
    expect((resultado.value as Contrasena).valor).toBe('  abc   ');
  });
});
