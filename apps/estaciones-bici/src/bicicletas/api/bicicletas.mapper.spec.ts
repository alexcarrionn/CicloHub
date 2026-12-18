import { UniqueEntityID } from '@app/shared';
import { Bicicleta } from '../dominio/bicicleta';
import { EstadoBici } from '../dominio/estado-bici';
import { BiciMapper } from './bicicletas.mapper';

describe('BiciMapper', () => {
  it('devuelve solo los datos públicos de la bicicleta', () => {
    const id = UniqueEntityID.create();
    const datosPublicos = {
      codigoBicicleta: 'BICI-3B241101E2BB',
      modelo: 'Urbana 3',
      estado: EstadoBici.DISPONIBLE,
      fechaAlta: new Date('2026-12-17T10:00:00Z'),
    };
    const bicicleta = Bicicleta.create(
      {
        ...datosPublicos,
        gestorId: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10',
        fechaBaja: null,
        motivoBaja: null,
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
