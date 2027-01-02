import type { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import {
  ACTIVIDAD_CON_DATOS,
  ACTIVIDAD_VACIA,
  FECHA_INFORME,
  TRANSPORTISTA,
} from '../../../test/datos/actividad';
import { CAMPUS, MAYOR } from '../../../test/datos/estaciones';
import { textoDelPdf } from '../../../test/utilidades/texto-pdf';
import type { Estacion } from '../../estaciones/dominio/estacion';
import type { ActividadTransportista } from '../../actividad/dominio/actividad-transportista';
import { InformeTransportista } from '../dominio/informe-transportista';
import { GeneradorInformePdfKit } from './generador-informe-pdfkit';
import type { GraficasInforme } from './graficas-informe';

/** PNG de 1x1 píxel: basta para que PDFKit inserte la imagen. */
const PNG_MINIMO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

function leer(flujo: Readable): Promise<Buffer> {
  return buffer(flujo);
}

describe('GeneradorInformePdfKit', () => {
  let barras: jest.Mock;
  let generador: GeneradorInformePdfKit;

  beforeEach(() => {
    barras = jest.fn().mockResolvedValue(PNG_MINIMO);
    generador = new GeneradorInformePdfKit({
      barras,
    } as unknown as GraficasInforme);
  });

  async function pdfDe(
    actividad: ActividadTransportista,
    idioma: 'es' | 'en' = 'es',
    estaciones?: readonly Estacion[] | null,
  ) {
    const informe = InformeTransportista.crear({
      transportista: TRANSPORTISTA,
      actividad,
      generadoEn: FECHA_INFORME,
      estaciones,
    });
    return leer(await generador.generar(informe, idioma));
  }

  it('genera un PDF A4 terminado con el título en los metadatos', async () => {
    const pdf = await pdfDe(ACTIVIDAD_CON_DATOS);
    const contenido = pdf.toString('latin1');

    expect(contenido.startsWith('%PDF-')).toBe(true);
    expect(contenido.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(contenido).toContain('/MediaBox [0 0 595.28 841.89]');
    // PDFKit guarda el título como objeto aparte y lo referencia desde /Title.
    expect(contenido).toMatch(/\/Title \d+ 0 R/);
    expect(contenido).toContain('(Informe del transportista)');
  });

  it('incluye mis datos, mis estaciones, mis bicis en tránsito y mis traslados', async () => {
    const texto = await textoDelPdf(await pdfDe(ACTIVIDAD_CON_DATOS));

    expect(texto).toEqual(
      expect.arrayContaining([
        'Informe del transportista',
        'Transportista: Lucía Pérez',
        'Generado el: 21 de diciembre de 2026, 11:00',
        'estacion-norte',
        'estacion-sur',
        'bici-9',
        'Traslados hechos',
        '2026-11',
      ]),
    );
    const indiceTraslados = texto.indexOf('Traslados hechos');
    expect(texto[indiceTraslados + 1]).toBe('3');
  });

  it('incluye una gráfica del resumen y otra de los traslados por mes', async () => {
    await pdfDe(ACTIVIDAD_CON_DATOS);

    expect(barras).toHaveBeenCalledTimes(2);
    expect(barras).toHaveBeenNthCalledWith(1, {
      titulo: 'Resumen',
      etiquetas: [
        'Estaciones en las que estoy inscrito',
        'Bicis en tránsito',
        'Traslados hechos',
      ],
      valores: [2, 1, 3],
    });
    expect(barras).toHaveBeenNthCalledWith(2, {
      titulo: 'Traslados por mes',
      etiquetas: ['2026-10', '2026-11', '2026-12'],
      valores: [1, 0, 2],
    });
  });

  it('sin actividad se genera igual, con los apartados vacíos o a cero', async () => {
    const texto = await textoDelPdf(await pdfDe(ACTIVIDAD_VACIA));

    expect(texto.filter((linea) => linea === 'Ninguna')).toHaveLength(2);
    expect(texto).toContain('Todavía no has hecho ningún traslado.');
    expect(barras).toHaveBeenCalledTimes(1);
    expect(barras).toHaveBeenCalledWith(
      expect.objectContaining({ valores: [0, 0, 0] }),
    );
  });

  it('escribe el informe en inglés si se pide', async () => {
    const pdf = await pdfDe(ACTIVIDAD_VACIA, 'en');

    expect(await textoDelPdf(pdf)).toEqual(
      expect.arrayContaining([
        'Transporter report',
        'None',
        'You have not made any transfers yet.',
      ]),
    );
    expect(pdf.toString('latin1')).toContain('(Transporter report)');
  });

  it('escribe la dirección, el código postal, los anclajes y los huecos de cada estación inscrita', async () => {
    const texto = await textoDelPdf(
      await pdfDe(
        {
          ...ACTIVIDAD_CON_DATOS,
          estacionesInscritas: [CAMPUS.id, MAYOR.id, 'estacion-dada-de-baja'],
        },
        'es',
        [CAMPUS, MAYOR],
      ),
    );

    expect(texto).toEqual(
      expect.arrayContaining([
        'Dirección',
        'Código postal',
        'Anclajes',
        'Huecos libres',
        '30100',
        '8',
        'Sí',
        'Plaza Mayor, 1',
        '30001',
        '12',
        'No',
        'estacion-dada-de-baja',
      ]),
    );
    // PDFKit parte en dos líneas los textos que no caben en la columna.
    const seguido = texto.join('');
    expect(seguido).toContain('Campus Universitario, s/n');
    expect(seguido).toContain('Dada de baja o no encontrada');
    expect(texto).not.toContain(CAMPUS.id);
  });

  it('la tabla de estaciones sale en inglés si se pide', async () => {
    const texto = await textoDelPdf(
      await pdfDe(
        { ...ACTIVIDAD_CON_DATOS, estacionesInscritas: [CAMPUS.id] },
        'en',
        [CAMPUS],
      ),
    );

    expect(texto).toEqual(
      expect.arrayContaining([
        'Address',
        'Postcode',
        'Docks',
        'Free docks',
        'Yes',
      ]),
    );
  });

  it('sin los datos de CicloHub lista los identificadores y lo avisa', async () => {
    const texto = await textoDelPdf(
      await pdfDe(ACTIVIDAD_CON_DATOS, 'es', null),
    );

    expect(texto).toEqual(
      expect.arrayContaining(['estacion-norte', 'estacion-sur']),
    );
    expect(texto.join(' ')).toContain('CicloHub no ha respondido');
  });

  it('sin estaciones inscritas no avisa aunque no haya datos de CicloHub', async () => {
    const texto = await textoDelPdf(await pdfDe(ACTIVIDAD_VACIA, 'es', null));

    expect(texto.join(' ')).not.toContain('CicloHub no ha respondido');
  });

  it('pasa la gráfica a otra página si no cabe en la actual', async () => {
    const muchasEstaciones = Array.from(
      { length: 40 },
      (_v, i) => `estacion-${i}`,
    );
    const pdf = await pdfDe({
      ...ACTIVIDAD_CON_DATOS,
      estacionesInscritas: muchasEstaciones,
    });

    const paginas = pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? [];
    expect(paginas.length).toBeGreaterThan(1);
  });
});
