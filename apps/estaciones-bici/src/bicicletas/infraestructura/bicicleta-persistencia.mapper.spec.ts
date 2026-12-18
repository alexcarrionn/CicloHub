import { UniqueEntityID } from '@app/shared';
import { Bicicleta } from '../dominio/bicicleta';
import { EstadoBici } from '../dominio/estado-bici';
import { BicicletaPersistenciaMapper } from './bicicleta-persistencia.mapper';

const ID = '3b241101-e2bb-4255-8caf-4136c566a962';

/** Los datos de la baja van rellenos para comprobar todas las columnas. */
const FILA = {
  id: ID,
  gestorId: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10',
  codigoBicicleta: 'BICI-3B241101E2BB',
  modelo: 'Urbana 3',
  estado: EstadoBici.BAJA,
  fechaAlta: new Date('2026-12-17T10:00:00Z'),
  fechaBaja: new Date('2026-12-18T10:00:00Z'),
  motivoBaja: 'Cuadro roto',
};

describe('BicicletaPersistenciaMapper', () => {
  it('pasa todos los datos de la bicicleta a su tabla', () => {
    const { id, ...props } = FILA;
    const bicicleta = Bicicleta.create(props, UniqueEntityID.create(id))
      .value as Bicicleta;

    expect(BicicletaPersistenciaMapper.aPersistencia(bicicleta)).toEqual(FILA);
  });

  it('reconstruye la bicicleta con su id y sin repetir el evento', () => {
    const { id, ...props } = FILA;

    const bicicleta = BicicletaPersistenciaMapper.aDominio(FILA);

    expect(bicicleta.id.value).toBe(id);
    expect(bicicleta).toMatchObject(props);
    expect(bicicleta.pullDomainEvents()).toEqual([]);
  });

  it('lanza una excepción si la fila guardada no es válida', () => {
    expect(() =>
      BicicletaPersistenciaMapper.aDominio({ ...FILA, modelo: '' }),
    ).toThrow(`Bicicleta ${ID} no válida en la base de datos`);
  });
});
