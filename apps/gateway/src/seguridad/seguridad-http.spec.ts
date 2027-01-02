import type { INestApplication } from '@nestjs/common';
import {
  configurarSeguridadHttp,
  origenesPermitidos,
  VARIABLE_ORIGENES_CORS,
} from './seguridad-http';

describe('origenesPermitidos', () => {
  describe('sin orígenes: ningún navegador puede llamar desde otra web', () => {
    it.each([
      ['sin variable', undefined],
      ['vacía', ''],
      ['solo espacios y comas', ' , ,'],
    ])('%s devuelve una lista vacía', (_caso, valor) => {
      expect(origenesPermitidos(valor)).toEqual([]);
    });
  });

  describe('orígenes válidos', () => {
    it('admite un origen https', () => {
      expect(origenesPermitidos('https://ciclohub.es')).toEqual([
        'https://ciclohub.es',
      ]);
    });

    it('admite varios, con espacios y una coma al final, y con puerto', () => {
      expect(
        origenesPermitidos(' https://ciclohub.es , http://localhost:5173,'),
      ).toEqual(['https://ciclohub.es', 'http://localhost:5173']);
    });
  });

  describe('orígenes no válidos: la pasarela no arranca', () => {
    it.each([
      ['el comodín', '*'],
      ['sin protocolo', 'ciclohub.es'],
      ['otro protocolo', 'ftp://ciclohub.es'],
      ['con ruta', 'https://ciclohub.es/app'],
      ['con barra final', 'https://ciclohub.es/'],
    ])('rechaza %s', (_caso, origen) => {
      expect(() => origenesPermitidos(origen)).toThrow(VARIABLE_ORIGENES_CORS);
    });

    it('rechaza la lista entera aunque solo uno esté mal', () => {
      expect(() => origenesPermitidos('https://ciclohub.es,*')).toThrow('«*»');
    });
  });
});

describe('configurarSeguridadHttp', () => {
  function appFalsa() {
    const app = { use: jest.fn(), enableCors: jest.fn() };
    return { app, nest: app as unknown as INestApplication };
  }

  afterEach(() => {
    delete process.env[VARIABLE_ORIGENES_CORS];
  });

  it('añade helmet y un CORS solo para los orígenes indicados', () => {
    const { app, nest } = appFalsa();

    configurarSeguridadHttp(nest, ['https://ciclohub.es']);

    expect(app.use).toHaveBeenCalledTimes(1);
    expect(app.enableCors).toHaveBeenCalledWith({
      origin: ['https://ciclohub.es'],
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      allowedHeaders: ['Authorization', 'Content-Type'],
      exposedHeaders: ['Location', 'X-Cache'],
      maxAge: 600,
    });
  });

  it('sin orígenes explícitos, los lee de CORS_ORIGENES', () => {
    process.env[VARIABLE_ORIGENES_CORS] = 'http://localhost:5173';
    const { app, nest } = appFalsa();

    configurarSeguridadHttp(nest);

    expect(app.enableCors).toHaveBeenCalledWith(
      expect.objectContaining({ origin: ['http://localhost:5173'] }),
    );
  });

  it('no arranca si CORS_ORIGENES tiene un comodín', () => {
    process.env[VARIABLE_ORIGENES_CORS] = '*';
    const { app, nest } = appFalsa();

    expect(() => configurarSeguridadHttp(nest)).toThrow(VARIABLE_ORIGENES_CORS);
    expect(app.use).not.toHaveBeenCalled();
  });
});
