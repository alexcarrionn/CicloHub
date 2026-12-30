import { aEstacionLlenaRecibida } from './estacion-llena.mapper';

const MENSAJE = {
  idEvento: '2d9e3b1c-5f4a-4b7c-8d8e-9f0a1b2c3d4e',
  tipo: 'EstacionLlena',
  ocurridoEn: '2026-12-28T10:00:00.000Z',
  version: 1,
  datos: {
    estacionId: 'estacion-1',
    gestorId: 'gestor-1',
    bicicletaId: 'bici-1',
    usuarioId: 'usuario-1',
  },
};

describe('aEstacionLlenaRecibida', () => {
  it('traduce el sobre de EstacionLlena al aviso de la aplicación', () => {
    expect(aEstacionLlenaRecibida(MENSAJE)).toEqual({
      idEvento: MENSAJE.idEvento,
      ocurridoEn: new Date('2026-12-28T10:00:00.000Z'),
      datos: {
        gestorId: 'gestor-1',
        bicicletaId: 'bici-1',
        estacionId: 'estacion-1',
        usuarioId: 'usuario-1',
      },
    });
  });

  it.each(['estacionId', 'gestorId', 'bicicletaId', 'usuarioId'])(
    'falla si falta %s',
    (campo) => {
      const mensaje = {
        ...MENSAJE,
        datos: { ...MENSAJE.datos, [campo]: undefined },
      };

      expect(() => aEstacionLlenaRecibida(mensaje)).toThrow(
        `EstacionLlena ${MENSAJE.idEvento} sin el campo de texto ${campo}`,
      );
    },
  );
});
