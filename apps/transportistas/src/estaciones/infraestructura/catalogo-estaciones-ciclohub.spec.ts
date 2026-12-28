import type { ClienteCiclohub } from '../../ciclohub/cliente-ciclohub';
import { CatalogoEstacionesCiclohub } from './catalogo-estaciones-ciclohub';

describe('CatalogoEstacionesCiclohub', () => {
  it('pide las estaciones a CicloHub y se queda con lo que usa la app', async () => {
    const estacion = {
      id: 'e1',
      nombre: 'Calle Mayor, 1',
      codigoPostal: '30001',
      capacidad: 10,
    };
    const pedir = jest
      .fn()
      .mockResolvedValue([
        { ...estacion, latitud: 37.98, longitud: -1.13, estado: 'ACTIVA' },
      ]);
    const catalogo = new CatalogoEstacionesCiclohub({
      pedir,
    } as unknown as ClienteCiclohub);

    await expect(catalogo.listar()).resolves.toEqual([estacion]);
    expect(pedir).toHaveBeenCalledWith({ url: '/estaciones' });
  });
});
