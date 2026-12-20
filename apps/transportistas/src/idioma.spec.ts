import { resolverIdioma, TEXTOS } from './idioma';

describe('resolverIdioma', () => {
  it('prioriza la selección inglesa sobre el idioma del navegador', () => {
    expect(resolverIdioma('en', 'es')).toBe('en');
  });

  it('prioriza la selección española sobre el idioma del navegador', () => {
    expect(resolverIdioma('es', 'en')).toBe('es');
  });

  it('usa el idioma inglés aceptado si la selección no es válida', () => {
    expect(resolverIdioma('fr', ['en'])).toBe('en');
  });

  it('usa español cuando el navegador no prefiere un idioma compatible', () => {
    expect(resolverIdioma(undefined, false)).toBe('es');
  });

  it('mantiene Transportistas como nombre propio en ambos idiomas', () => {
    expect(TEXTOS.es.nombreAplicacion).toBe('Transportistas');
    expect(TEXTOS.en.nombreAplicacion).toBe('Transportistas');
  });
});
