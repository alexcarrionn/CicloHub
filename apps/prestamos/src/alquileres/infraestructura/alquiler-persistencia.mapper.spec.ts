import { Alquiler } from '../dominio/alquiler';
import { AlquilerPersistenciaMapper } from './alquiler-persistencia.mapper';

const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const USUARIO_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const INICIO = new Date('2026-12-22T11:05:00.000Z');

describe('AlquilerPersistenciaMapper', () => {
  it('mapea el alquiler al modelo de PostgreSQL', () => {
    const alquiler = Alquiler.iniciar({
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      inicio: INICIO,
    }).value as Alquiler;

    const fila = AlquilerPersistenciaMapper.aPersistencia(alquiler);

    expect(fila).toMatchObject({
      id: alquiler.id.value,
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      inicio: INICIO,
      fin: null,
    });
  });

  it('reconstruye sin cambiar id ni volver a registrar eventos', () => {
    const origen = Alquiler.iniciar({
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      inicio: INICIO,
    }).value as Alquiler;
    origen.pullDomainEvents();
    const fila = AlquilerPersistenciaMapper.aPersistencia(origen);

    const reconstruido = AlquilerPersistenciaMapper.aDominio(fila);

    expect(reconstruido.id.equals(origen.id)).toBe(true);
    expect(reconstruido.pullDomainEvents()).toEqual([]);
    expect(reconstruido).toMatchObject({
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      inicio: INICIO,
      fin: null,
    });
  });
});
