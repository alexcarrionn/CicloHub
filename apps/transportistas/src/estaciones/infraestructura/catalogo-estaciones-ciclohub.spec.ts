import { ServiceUnavailableException } from '@nestjs/common';
import type { ClienteCiclohub } from '../../ciclohub/cliente-ciclohub';
import { ErrorCiclohub } from '../../ciclohub/error-ciclohub';
import { CatalogoEstacionesCiclohub } from './catalogo-estaciones-ciclohub';

describe('CatalogoEstacionesCiclohub', () => {
  const pedir = jest.fn();
  const catalogo = new CatalogoEstacionesCiclohub({
    pedir,
  } as unknown as ClienteCiclohub);

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('pide las estaciones a CicloHub y se queda con lo que usa la app', async () => {
    const estacion = {
      id: 'e1',
      nombre: 'Calle Mayor, 1',
      codigoPostal: '30001',
      capacidad: 10,
    };
    pedir.mockResolvedValue([
      { ...estacion, latitud: 37.98, longitud: -1.13, estado: 'ACTIVA' },
    ]);

    await expect(catalogo.listar()).resolves.toEqual([estacion]);
    expect(pedir).toHaveBeenCalledWith({ url: '/estaciones' });
  });

  it('si CicloHub rechaza la cuenta de la app, da 503', async () => {
    pedir.mockRejectedValue(new ErrorCiclohub(403, 'ROL_NO_PERMITIDO'));

    await expect(catalogo.listar()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('no esconde un fallo inesperado', async () => {
    const fallo = new Error('inesperado');
    pedir.mockRejectedValue(fallo);

    await expect(catalogo.listar()).rejects.toBe(fallo);
  });
});
