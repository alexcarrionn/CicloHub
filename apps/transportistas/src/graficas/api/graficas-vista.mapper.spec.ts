import { TEXTOS } from '../../idioma';
import type { DatosGraficas } from '../dominio/datos-graficas';
import { prepararGraficasVista } from './graficas-vista.mapper';

const DATOS: DatosGraficas = {
  trasladosPorMes: [
    { mes: '2026-11', total: 1 },
    { mes: '2026-12', total: 2 },
  ],
  ocupacion: { bicicletas: 5, huecosLibres: 3 },
};

describe('prepararGraficasVista', () => {
  it('prepara los resúmenes en español y los datos para Chart.js', () => {
    const vista = prepararGraficasVista(DATOS, 'es', TEXTOS.es);

    expect(vista.resumenTraslados).toContain(': 1');
    expect(vista.resumenTraslados).toContain(': 2');
    expect(vista.resumenOcupacion).toBe('Bicicletas: 5. Huecos libres: 3.');
    expect(JSON.parse(vista.datosJson)).toEqual(DATOS);
  });

  it('prepara los resúmenes en inglés', () => {
    const vista = prepararGraficasVista(DATOS, 'en', TEXTOS.en);

    expect(vista.resumenTraslados).toMatch(/^[A-Za-z]+ 2026: 1; /);
    expect(vista.resumenOcupacion).toBe('Bikes: 5. Free docks: 3.');
  });

  it('escapa caracteres peligrosos en el JSON embebido en HTML', () => {
    const datos = {
      ...DATOS,
      nota: '</script><script>alert(1)</script>\u2028\u2029',
    };

    const vista = prepararGraficasVista(datos, 'es', TEXTOS.es);

    expect(vista.datosJson).not.toContain('<');
    expect(vista.datosJson).not.toContain('\u2028');
    expect(vista.datosJson).not.toContain('\u2029');
    expect(JSON.parse(vista.datosJson)).toEqual(datos);
  });

  it('sin traslados ni ocupación usa los textos de estado vacío', () => {
    const vista = prepararGraficasVista(
      { trasladosPorMes: [], ocupacion: null },
      'es',
      TEXTOS.es,
    );

    expect(vista.resumenTraslados).toBe(TEXTOS.es.sinTraslados);
    expect(vista.resumenOcupacion).toBe('');
    expect(JSON.parse(vista.datosJson)).toEqual({
      trasladosPorMes: [],
      ocupacion: null,
    });
  });
});
