import type { DataSource } from 'typeorm';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from './pruebas';

const URL_PRUEBAS = 'postgres://postgres:pruebas@localhost:5433/usuarios_test';
const URL_DESARROLLO = 'postgres://usuarios:clave@localhost:5432/usuarios';

/** DataSource falso: la primera consulta devuelve el nombre de la base. */
function conexionA(base: string) {
  const query = jest.fn().mockResolvedValueOnce([{ base }]);
  return { dataSource: { query } as unknown as DataSource, query };
}

describe('Apoyo para las pruebas con base de datos', () => {
  describe('urlBaseDePruebas (caja negra)', () => {
    it('devuelve la URL si la base termina en _test', () => {
      const url = urlBaseDePruebas('DATABASE_URL_USUARIOS', {
        DATABASE_URL_USUARIOS: URL_PRUEBAS,
      });

      expect(url).toBe(URL_PRUEBAS);
    });

    it('falla si falta la variable', () => {
      expect(() => urlBaseDePruebas('DATABASE_URL_USUARIOS', {})).toThrow(
        /Falta la variable DATABASE_URL_USUARIOS/,
      );
    });

    it.each([
      ['de desarrollo', URL_DESARROLLO],
      ['con _test en medio', 'postgres://u:c@localhost:5432/usuarios_test_v2'],
    ])('falla con una base %s', (_caso, url) => {
      expect(() =>
        urlBaseDePruebas('DATABASE_URL_USUARIOS', {
          DATABASE_URL_USUARIOS: url,
        }),
      ).toThrow(/no es de pruebas/);
    });
  });

  describe('comprobarBaseDePruebas', () => {
    it('no falla conectado a una base de pruebas', async () => {
      const { dataSource } = conexionA('usuarios_test');

      await expect(comprobarBaseDePruebas(dataSource)).resolves.toBeUndefined();
    });

    it('falla conectado a otra base', async () => {
      const { dataSource } = conexionA('usuarios');

      await expect(comprobarBaseDePruebas(dataSource)).rejects.toThrow(
        /no es de pruebas/,
      );
    });
  });

  // Caminos básicos: nombre no válido, base que no es de pruebas, lista
  // vacía y vaciado.
  describe('vaciarTablas (caminos básicos)', () => {
    it('vacía las tablas indicadas de la base de pruebas', async () => {
      const { dataSource, query } = conexionA('usuarios_test');

      await vaciarTablas(dataSource, ['solicitudes_alta', 'usuarios']);

      expect(query).toHaveBeenLastCalledWith(
        'TRUNCATE TABLE "solicitudes_alta", "usuarios" RESTART IDENTITY CASCADE',
      );
    });

    it('no borra nada si la base no es de pruebas', async () => {
      const { dataSource, query } = conexionA('usuarios');

      await expect(
        vaciarTablas(dataSource, ['solicitudes_alta']),
      ).rejects.toThrow(/no es de pruebas/);
      expect(query).toHaveBeenCalledTimes(1);
    });

    it('rechaza un nombre de tabla con caracteres no permitidos', async () => {
      const { dataSource, query } = conexionA('usuarios_test');

      await expect(
        vaciarTablas(dataSource, ['usuarios"; DROP TABLE x; --']),
      ).rejects.toThrow(/Nombre de tabla no válido/);
      expect(query).not.toHaveBeenCalled();
    });

    it('sin tablas solo hace la comprobación', async () => {
      const { dataSource, query } = conexionA('usuarios_test');

      await vaciarTablas(dataSource, []);

      expect(query).toHaveBeenCalledTimes(1);
    });
  });
});
