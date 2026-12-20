import { UniqueEntityID } from '@app/shared';
import { PasoPorEstacion } from '../dominio/paso-por-estacion';
import { PasoPorEstacionPersistenciaMapper } from './paso-por-estacion-persistencia.mapper';

const FILA = {
  id: '3b241101-e2bb-4255-8caf-4136c566a962',
  gestorId: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10',
  bicicletaId: '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50',
  estacionId: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
  llegadaEn: new Date('2026-12-18T09:30:00Z'),
};

describe('PasoPorEstacionPersistenciaMapper', () => {
  it('pasa todos los datos del paso a su tabla', () => {
    const { id, ...props } = FILA;
    const paso = PasoPorEstacion.reconstruir(props, UniqueEntityID.create(id));

    expect(PasoPorEstacionPersistenciaMapper.aPersistencia(paso)).toEqual(FILA);
  });

  it('reconstruye el paso con su id', () => {
    const { id, ...props } = FILA;

    const paso = PasoPorEstacionPersistenciaMapper.aDominio(FILA);

    expect(paso.id.value).toBe(id);
    expect(paso).toMatchObject(props);
  });
});
