import { UniqueEntityID } from '@app/shared';
import { BicicletaAlquilable } from '../dominio/bicicleta-alquilable';
import { EstadoBicicletaAlquilable } from '../dominio/estado-bicicleta-alquilable';
import { BicicletaAlquilablePersistenciaMapper } from './bicicleta-alquilable-persistencia.mapper';

const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';

describe('BicicletaAlquilablePersistenciaMapper', () => {
  it('convierte la proyección a fila y la reconstruye sin eventos', () => {
    const bicicleta = BicicletaAlquilable.reconstruir(
      {
        gestorId: GESTOR_ID,
        estado: EstadoBicicletaAlquilable.DISPONIBLE,
      },
      UniqueEntityID.create(BICICLETA_ID),
    );

    const fila = BicicletaAlquilablePersistenciaMapper.aPersistencia(bicicleta);
    const reconstruida = BicicletaAlquilablePersistenciaMapper.aDominio(fila);

    expect(fila).toMatchObject({
      id: BICICLETA_ID,
      gestorId: GESTOR_ID,
      estado: EstadoBicicletaAlquilable.DISPONIBLE,
    });
    expect(reconstruida.id.equals(bicicleta.id)).toBe(true);
    expect(reconstruida.estaDisponible()).toBe(true);
  });
});
