import { GraficasInforme } from './graficas-informe';

const CABECERA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

describe('GraficasInforme', () => {
  const graficas = new GraficasInforme();
  const serie = {
    titulo: 'Traslados',
    etiquetas: ['2026-11', '2026-12'],
    valores: [1, 2],
  };

  it('configura una gráfica de barras de Chart.js sin animación y con el eje Y desde 0', () => {
    const configuracion = graficas.configuracionBarras(serie);

    expect(configuracion.type).toBe('bar');
    expect(configuracion.data.labels).toEqual(['2026-11', '2026-12']);
    expect(configuracion.data.datasets[0].data).toEqual([1, 2]);
    expect(configuracion.data.datasets[0].label).toBe('Traslados');
    expect(configuracion.options?.animation).toBe(false);
    expect(configuracion.options?.scales?.y).toMatchObject({
      beginAtZero: true,
    });
  });

  it('dibuja la gráfica en el servidor como PNG', async () => {
    const png = await graficas.barras(serie);

    expect(png.subarray(0, 4)).toEqual(CABECERA_PNG);
  });
});
