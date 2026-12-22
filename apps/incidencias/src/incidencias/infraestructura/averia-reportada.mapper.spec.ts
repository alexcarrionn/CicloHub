import { LONGITUD_MAXIMA_DESCRIPCION_AVERIA } from '@app/contratos';
import { Incidencia } from '../dominio/incidencia';
import { aAveriaRecibida } from './averia-reportada.mapper';

const MENSAJE = {
  idEvento: '0b7c1f9a-3d2e-4f5a-8b6c-7d8e9f0a1b2c',
  tipo: 'AveriaReportada',
  ocurridoEn: '2026-12-21T10:00:00.000Z',
  version: 1,
  datos: {
    alquilerId: 'alquiler-1',
    bicicletaId: 'bici-1',
    estacionId: 'estacion-1',
    usuarioId: 'usuario-1',
    gestorId: 'gestor-1',
    descripcion: 'Freno roto',
  },
};

describe('aAveriaRecibida', () => {
  it('traduce el sobre de AveriaReportada a la avería de la aplicación', () => {
    expect(aAveriaRecibida(MENSAJE)).toEqual({
      idEvento: MENSAJE.idEvento,
      ocurridoEn: new Date('2026-12-21T10:00:00.000Z'),
      datos: {
        gestorId: 'gestor-1',
        bicicletaId: 'bici-1',
        estacionId: 'estacion-1',
        usuarioId: 'usuario-1',
        descripcion: 'Freno roto',
      },
    });
  });

  it.each([
    ['no es un objeto', 'texto'],
    ['es null', null],
    ['no tiene idEvento', { ...MENSAJE, idEvento: undefined }],
    ['no tiene ocurridoEn', { ...MENSAJE, ocurridoEn: 3 }],
    ['no tiene datos', { ...MENSAJE, datos: null }],
    ['tiene datos de texto', { ...MENSAJE, datos: 'bici-1' }],
  ])('falla si el mensaje %s', (_caso, mensaje) => {
    expect(() => aAveriaRecibida(mensaje)).toThrow(
      'AveriaReportada sin el formato de EventoIntegracion',
    );
  });

  it('falla si la fecha no es válida', () => {
    expect(() =>
      aAveriaRecibida({ ...MENSAJE, ocurridoEn: 'ayer por la tarde' }),
    ).toThrow(`AveriaReportada ${MENSAJE.idEvento} con fecha no válida`);
  });

  it.each([
    'alquilerId',
    'bicicletaId',
    'estacionId',
    'usuarioId',
    'gestorId',
    'descripcion',
  ])('falla si %s no es texto', (campo) => {
    expect(() =>
      aAveriaRecibida({ ...MENSAJE, datos: { ...MENSAJE.datos, [campo]: 7 } }),
    ).toThrow(
      `AveriaReportada ${MENSAJE.idEvento} sin el campo de texto ${campo}`,
    );
  });
});

describe('contrato de AveriaReportada', () => {
  it('incidencias acepta la misma longitud máxima de descripción que valida prestamos', () => {
    expect(Incidencia.MAX_DESCRIPCION).toBe(LONGITUD_MAXIMA_DESCRIPCION_AVERIA);
  });
});
