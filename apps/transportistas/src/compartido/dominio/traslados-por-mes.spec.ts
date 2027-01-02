import { agruparTrasladosPorMes } from './traslados-por-mes';

const trasladoEn = (fecha: string) => ({ fecha: new Date(fecha) });

describe('agruparTrasladosPorMes', () => {
  it('sin traslados devuelve una lista vacía', () => {
    expect(agruparTrasladosPorMes([])).toEqual([]);
  });

  it('cuenta cada mes, ordena y rellena los meses intermedios con 0', () => {
    const resultado = agruparTrasladosPorMes([
      trasladoEn('2026-12-01T10:00:00Z'),
      trasladoEn('2026-10-03T10:00:00Z'),
      trasladoEn('2026-12-05T10:00:00Z'),
    ]);

    expect(resultado).toEqual([
      { mes: '2026-10', total: 1 },
      { mes: '2026-11', total: 0 },
      { mes: '2026-12', total: 2 },
    ]);
  });

  it('cuenta el mes en hora de Madrid y pasa de año', () => {
    const resultado = agruparTrasladosPorMes([
      trasladoEn('2026-10-31T22:59:59Z'),
      trasladoEn('2026-10-31T23:30:00Z'),
      trasladoEn('2026-12-31T23:30:00Z'),
    ]);

    expect(resultado).toEqual([
      { mes: '2026-10', total: 1 },
      { mes: '2026-11', total: 1 },
      { mes: '2026-12', total: 0 },
      { mes: '2027-01', total: 1 },
    ]);
  });
});
