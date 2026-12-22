import { DataSource } from 'typeorm';
import { ConsultaEstacionesCercanas } from '../aplicacion/consulta-estaciones-cercanas';
import { Capacidad } from '../dominio/capacidad';
import { Estacion } from '../dominio/estacion';
import { EstadoEstacion } from '../dominio/estado-estacion';
import { Ubicacion } from '../dominio/ubicacion';
import { TransaccionEstacionesTypeorm } from './transaccion-estaciones-typeorm';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';

function estacion(): Estacion {
  return Estacion.create({
    gestorId: GESTOR_ID,
    estado: EstadoEstacion.ACTIVA,
    ubicacion: Ubicacion.create({
      nombre: 'Calle Mayor',
      codigoPostal: '30001',
      latitud: 37.98,
      longitud: -1.13,
    }).value as Ubicacion,
    capacidad: Capacidad.create(2).value as Capacidad,
    anclajes: [],
  }).value as Estacion;
}

describe('TransaccionEstacionesTypeorm', () => {
  const orden: string[] = [];
  const tabla = {
    save: jest.fn(() => {
      orden.push('guardar');
      return Promise.resolve();
    }),
  };
  const dataSource = {
    transaction: jest.fn(
      async (trabajo: (manager: unknown) => Promise<unknown>) => {
        const resultado = await trabajo({ getRepository: () => tabla });
        orden.push('commit');
        return resultado;
      },
    ),
  };
  const consulta = {
    invalidarCatalogo: jest.fn((gestorId: string) => {
      orden.push(`invalidar ${gestorId}`);
      return Promise.resolve();
    }),
  };
  const transaccion = new TransaccionEstacionesTypeorm(
    dataSource as unknown as DataSource,
    consulta as unknown as ConsultaEstacionesCercanas,
  );

  beforeEach(() => {
    orden.length = 0;
    jest.clearAllMocks();
  });

  it('guarda dentro de la transacción y borra la caché del gestor después del commit', async () => {
    const resultado = await transaccion.ejecutar(async (estaciones) => {
      await estaciones.save(estacion());
      return 'hecho';
    });

    expect(resultado).toBe('hecho');
    expect(orden).toEqual(['guardar', 'commit', `invalidar ${GESTOR_ID}`]);
  });

  it('si no guarda nada, no borra la caché', async () => {
    await transaccion.ejecutar(() => Promise.resolve(null));

    expect(consulta.invalidarCatalogo).not.toHaveBeenCalled();
  });

  it('si la transacción falla, no borra la caché y propaga el error', async () => {
    dataSource.transaction.mockRejectedValueOnce(new Error('fallo'));

    await expect(
      transaccion.ejecutar(() => Promise.resolve(null)),
    ).rejects.toThrow('fallo');
    expect(consulta.invalidarCatalogo).not.toHaveBeenCalled();
  });
});
