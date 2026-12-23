import { Injectable } from '@nestjs/common';
import type { ChartConfiguration } from 'chart.js';
import { ChartJSNodeCanvas } from 'chartjs-node-canvas';

export const ANCHO_GRAFICA = 1000;
export const ALTO_GRAFICA = 500;
const COLOR_BARRAS = '#2563eb';
/** La imagen se reduce a la mitad en el PDF: las letras van al doble. */
const TAMANO_LETRA_EJES = 22;

export interface SerieGrafica {
  readonly titulo: string;
  readonly etiquetas: readonly string[];
  readonly valores: readonly number[];
}

/**
 * Dibuja las gráficas del informe en el servidor con chartjs-node-canvas
 * (sesión 10): la misma configuración de Chart.js que en el navegador, pero
 * el resultado es un PNG en un `Buffer` que se mete en el PDF.
 */
@Injectable()
export class GraficasInforme {
  private readonly lienzo = new ChartJSNodeCanvas({
    width: ANCHO_GRAFICA,
    height: ALTO_GRAFICA,
    backgroundColour: 'white',
  });

  configuracionBarras(serie: SerieGrafica): ChartConfiguration<'bar'> {
    return {
      type: 'bar',
      data: {
        labels: [...serie.etiquetas],
        datasets: [
          {
            label: serie.titulo,
            data: [...serie.valores],
            backgroundColor: COLOR_BARRAS,
          },
        ],
      },
      options: {
        // En el servidor no hay animación: se dibuja una sola vez.
        animation: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { font: { size: TAMANO_LETRA_EJES } } },
          y: {
            beginAtZero: true,
            ticks: { precision: 0, font: { size: TAMANO_LETRA_EJES } },
          },
        },
      },
    };
  }

  barras(serie: SerieGrafica): Promise<Buffer> {
    return this.lienzo.renderToBuffer(
      this.configuracionBarras(serie),
      'image/png',
    );
  }
}
