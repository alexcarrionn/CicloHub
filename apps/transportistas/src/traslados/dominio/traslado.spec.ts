import { terminarTraslado } from './traslado';

const RECOGIDA = new Date('2026-12-28T09:00:00Z');

describe('terminarTraslado', () => {
  it('guarda la estación de origen, la de destino, la fecha de la recogida y la de la entrega', () => {
    const fecha = new Date('2026-12-28T09:40:00Z');

    const traslado = terminarTraslado(
      {
        transportistaId: 't-1',
        bicicletaId: 'bici-1',
        estacionOrigenId: 'origen',
        recogidaEn: RECOGIDA,
      },
      'destino',
      fecha,
    );

    expect(traslado).toEqual({
      transportistaId: 't-1',
      bicicletaId: 'bici-1',
      estacionOrigenId: 'origen',
      estacionDestinoId: 'destino',
      recogidaEn: RECOGIDA,
      fecha,
    });
  });
});
