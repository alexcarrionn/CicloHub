import { terminarTraslado } from './traslado';

describe('terminarTraslado', () => {
  it('guarda la estación de origen, la de destino y la fecha de la entrega', () => {
    const fecha = new Date('2026-12-28T09:40:00Z');

    const traslado = terminarTraslado(
      {
        transportistaId: 't-1',
        bicicletaId: 'bici-1',
        estacionOrigenId: 'origen',
        recogidaEn: new Date('2026-12-28T09:00:00Z'),
      },
      'destino',
      fecha,
    );

    expect(traslado).toEqual({
      transportistaId: 't-1',
      bicicletaId: 'bici-1',
      estacionOrigenId: 'origen',
      estacionDestinoId: 'destino',
      fecha,
    });
  });
});
