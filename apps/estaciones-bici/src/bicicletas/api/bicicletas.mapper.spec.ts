import { UniqueEntityID } from '@app/shared';
import { Bicicleta } from '../dominio/bicicleta';
import { EstadoBici } from '../dominio/estado-bici';
import { BiciMapper } from './bicicletas.mapper';

describe('BiciMapper', () => {
  it.each([
    { estado: EstadoBici.DISPONIBLE, fechaBaja: null, motivoBaja: null },
    {
      estado: EstadoBici.BAJA,
      fechaBaja: new Date('2026-12-28T09:30:00Z'),
      motivoBaja: 'Cuadro partido',
    },
  ])('devuelve solo los datos públicos de una bici $estado', (situacion) => {
    const id = UniqueEntityID.create();
    const datosPublicos = {
      codigoBicicleta: 'BICI-3B241101E2BB',
      modelo: 'Urbana 3',
      fechaAlta: new Date('2026-12-17T10:00:00Z'),
      ...situacion,
    };
    const bicicleta = Bicicleta.create(
      {
        ...datosPublicos,
        gestorId: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10',
      },
      id,
    ).value as Bicicleta;

    // toEqual también falla si sobra algún campo, como el gestorId
    expect(BiciMapper.aDto(bicicleta)).toEqual({
      id: id.value,
      ...datosPublicos,
    });
  });
});
