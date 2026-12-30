import { buffer } from 'node:stream/consumers';
import {
  ACTIVIDAD_CON_DATOS,
  FECHA_INFORME,
  TRANSPORTISTA,
  traslado,
} from '../../../test/datos/actividad';
import { textoDelPdf } from '../../../test/utilidades/texto-pdf';
import type { ActividadTransportista } from '../../actividad/dominio/actividad-transportista';
import { InformeTransportista } from '../dominio/informe-transportista';
import { GeneradorInformePdfKit } from './generador-informe-pdfkit';
import type { GraficasInforme, SerieGrafica } from './graficas-informe';

/**
 * Pruebas metamórficas del PDF: no sabemos de antemano cómo es el PDF exacto
 * (el «oráculo»), pero sí cómo debe cambiar al cambiar la entrada.
 */

/** PNG de 1x1 píxel: basta para que PDFKit inserte la imagen. */
const PNG_MINIMO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

interface Salida {
  readonly texto: string[];
  readonly paginas: number;
  readonly series: SerieGrafica[];
}

async function generar(
  actividad: ActividadTransportista,
  idioma: 'es' | 'en' = 'es',
): Promise<Salida> {
  const series: SerieGrafica[] = [];
  const graficas = {
    barras: (serie: SerieGrafica) => {
      series.push(serie);
      return Promise.resolve(PNG_MINIMO);
    },
  } as unknown as GraficasInforme;
  const informe = InformeTransportista.crear({
    transportista: TRANSPORTISTA,
    actividad,
    generadoEn: FECHA_INFORME,
  });
  const pdf = await buffer(
    await new GeneradorInformePdfKit(graficas).generar(informe, idioma),
  );
  return {
    texto: await textoDelPdf(pdf),
    paginas: (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length,
    series,
  };
}

function valores(salida: Salida): readonly number[][] {
  return salida.series.map((serie) => [...serie.valores]);
}

describe('PDF del informe (pruebas metamórficas)', () => {
  it('el orden de los traslados no cambia el texto ni las gráficas (permutación)', async () => {
    const original = await generar(ACTIVIDAD_CON_DATOS);
    const desordenado = await generar({
      ...ACTIVIDAD_CON_DATOS,
      traslados: [...ACTIVIDAD_CON_DATOS.traslados].reverse(),
    });

    expect(desordenado.texto).toEqual(original.texto);
    expect(desordenado.series).toEqual(original.series);
  });

  it('en inglés tiene las mismas páginas y los mismos números en las gráficas (cambio de idioma)', async () => {
    const espanol = await generar(ACTIVIDAD_CON_DATOS, 'es');
    const ingles = await generar(ACTIVIDAD_CON_DATOS, 'en');

    expect(ingles.paginas).toBe(espanol.paginas);
    expect(valores(ingles)).toEqual(valores(espanol));
    expect(ingles.texto).not.toEqual(espanol.texto);
  });

  it('un traslado más suma uno en el resumen y en su mes (adición)', async () => {
    const original = await generar(ACTIVIDAD_CON_DATOS);
    const conUnoMas = await generar({
      ...ACTIVIDAD_CON_DATOS,
      traslados: [
        ...ACTIVIDAD_CON_DATOS.traslados,
        traslado('2026-12-10T10:00:00Z', 'bici-nueva'),
      ],
    });

    const [resumen, porMes] = valores(original);
    const [resumenNuevo, porMesNuevo] = valores(conUnoMas);
    // El resumen es [estaciones, bicis en tránsito, traslados].
    expect(resumenNuevo).toEqual([resumen[0], resumen[1], resumen[2] + 1]);
    expect(porMesNuevo).toEqual([
      ...porMes.slice(0, -1),
      porMes[porMes.length - 1] + 1,
    ]);
  });

  it('más estaciones inscritas nunca dan menos páginas (monotonía)', async () => {
    const salidas = await Promise.all(
      [0, 10, 20, 40, 80].map((cuantas) =>
        generar({
          ...ACTIVIDAD_CON_DATOS,
          estacionesInscritas: Array.from(
            { length: cuantas },
            (_v, i) => `estacion-${i}`,
          ),
        }),
      ),
    );
    // Promise.all mantiene el orden de las entradas.
    const paginas = salidas.map((salida) => salida.paginas);

    paginas.slice(1).forEach((actual, i) => {
      expect(actual).toBeGreaterThanOrEqual(paginas[i]);
    });
    expect(paginas[paginas.length - 1]).toBeGreaterThan(paginas[0]);
  });
});
