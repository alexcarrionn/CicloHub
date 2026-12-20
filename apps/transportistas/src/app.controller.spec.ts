import type { Request } from 'express';
import { AppController } from './app.controller';

describe('AppController', () => {
  it('construye el modelo de inicio con el idioma resuelto', () => {
    const controlador = new AppController();
    const peticion = {
      query: { lang: 'en' },
      acceptsLanguages: jest.fn().mockReturnValue('es'),
    } as unknown as Request;

    const modelo = controlador.inicio(peticion);

    expect(modelo).toMatchObject({
      idioma: 'en',
      esIdiomaEspanol: false,
      textos: {
        tituloPagina: 'Transportistas application',
      },
    });
  });
});
