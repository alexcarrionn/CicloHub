import { Capacidad } from '../dominio/capacidad';
import { Estacion } from '../dominio/estacion';
import { EstadoAnclaje } from '../dominio/estado-anclaje';
import { EstadoEstacion } from '../dominio/estado-estacion';
import { Ubicacion } from '../dominio/ubicacion';
import { EstacionPersistenciaMapper } from './estacion-persistencia.mapper';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const BICICLETA_ID = '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50';

/** Estación con el anclaje 1 averiado, el 2 con una bici y el 3 libre. */
function estacionConBici(): Estacion {
  const estacion = Estacion.darDeAlta(
    {
      gestorId: GESTOR_ID,
      ubicacion: Ubicacion.create({
        nombre: 'Calle Mayor, 1',
        codigoPostal: '03001',
        latitud: 38.3452,
        longitud: -0.481,
      }).value as Ubicacion,
      capacidad: Capacidad.create(3).value as Capacidad,
    },
    [],
  ).value as Estacion;
  estacion.cambiarEstadoAnclaje(1, EstadoAnclaje.AVERIADO);
  estacion.anclarBicicleta(BICICLETA_ID);
  return estacion;
}

describe('EstacionPersistenciaMapper', () => {
  it('pasa la estación y sus anclajes a sus tablas', () => {
    const estacion = estacionConBici();

    const entity = EstacionPersistenciaMapper.aPersistencia(estacion);

    expect(entity).toMatchObject({
      id: estacion.id.value,
      gestorId: GESTOR_ID,
      nombre: 'Calle Mayor, 1',
      codigoPostal: '03001',
      latitud: 38.3452,
      longitud: -0.481,
      capacidad: 3,
      estado: EstadoEstacion.ACTIVA,
      anclajes: [
        { numero: 1, estado: EstadoAnclaje.AVERIADO, bicicletaId: null },
        {
          numero: 2,
          estado: EstadoAnclaje.OPERATIVO,
          bicicletaId: BICICLETA_ID,
        },
        { numero: 3, estado: EstadoAnclaje.OPERATIVO, bicicletaId: null },
      ],
    });
  });

  it('reconstruye la misma estación, con los anclajes ordenados por número', () => {
    const estacion = estacionConBici();
    const entity = EstacionPersistenciaMapper.aPersistencia(estacion);
    entity.anclajes.reverse();

    expect(EstacionPersistenciaMapper.aDominio(entity)).toEqual(estacion);
  });

  it.each([{ nombre: '' }, { capacidad: 0 }, { gestorId: '' }])(
    'lanza una excepción si la fila guardada no es válida: %j',
    (cambios) => {
      const entity =
        EstacionPersistenciaMapper.aPersistencia(estacionConBici());

      expect(() =>
        EstacionPersistenciaMapper.aDominio({ ...entity, ...cambios }),
      ).toThrow(`Estación ${entity.id} no válida en la base de datos`);
    },
  );
});
