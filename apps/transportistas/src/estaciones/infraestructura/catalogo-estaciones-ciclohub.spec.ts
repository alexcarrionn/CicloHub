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
      estado: 'ACTIVA',
      tieneHuecosLibres: true,
      tieneBicisDisponibles: true,
    };
    pedir.mockResolvedValue([{ ...estacion, latitud: 37.98, longitud: -1.13 }]);

    await expect(catalogo.listar()).resolves.toEqual([estacion]);
    expect(pedir).toHaveBeenCalledWith({ url: '/estaciones/disponibilidad' });
  });

  it('consulta anclajes por id codificando el segmento de ruta', async () => {
    const anclajes = {
      estacionId: 'e1',
      capacidad: 10,
      capacidadUtil: 9,
      anclajes: [
        {
          numero: 1,
          estado: 'OPERATIVO',
          bicicletaId: 'bici-1',
          bicicletaEstado: 'DISPONIBLE',
        },
        {
          numero: 2,
          estado: 'OPERATIVO',
          bicicletaId: null,
          bicicletaEstado: null,
        },
      ],
    };
    pedir.mockResolvedValue(anclajes);

    await expect(catalogo.consultarAnclajes('id con espacio')).resolves.toEqual(
      anclajes,
    );
    expect(pedir).toHaveBeenCalledWith({
      url: '/estaciones/id%20con%20espacio/anclajes',
    });
  });

  it('devuelve null si la estación no existe en el gestor de la cuenta', async () => {
    pedir.mockRejectedValue(new ErrorCiclohub(404, 'ESTACION_NO_ENCONTRADA'));

    await expect(catalogo.consultarAnclajes('e1')).resolves.toBeNull();
  });

  it('si CicloHub rechaza la consulta de anclajes, da 503', async () => {
    pedir.mockRejectedValue(new ErrorCiclohub(403, 'ROL_NO_PERMITIDO'));

    await expect(catalogo.consultarAnclajes('e1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('propaga un fallo inesperado al consultar los anclajes', async () => {
    const fallo = new Error('inesperado');
    pedir.mockRejectedValue(fallo);

    await expect(catalogo.consultarAnclajes('e1')).rejects.toBe(fallo);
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
