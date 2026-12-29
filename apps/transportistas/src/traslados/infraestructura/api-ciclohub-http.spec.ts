import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { ClienteCiclohub } from '../../ciclohub/cliente-ciclohub';
import { ErrorCiclohub } from '../../ciclohub/error-ciclohub';
import { ErrorTraslado } from '../dominio/errores/error-traslado';
import { ApiCicloHubHttp } from './api-ciclohub-http';

const BICI = 'bici-1';

function crearApi() {
  const pedir = jest.fn(() => Promise.resolve({}));
  const api = new ApiCicloHubHttp({ pedir } as unknown as ClienteCiclohub);
  return { pedir, api };
}

describe('ApiCicloHubHttp', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('recoger llama a POST /bicicletas/:id/recogida con la estación', async () => {
    const { pedir, api } = crearApi();

    const resultado = await api.recoger(BICI, 'e-1');

    expect(resultado.isRight()).toBe(true);
    expect(pedir).toHaveBeenCalledWith({
      method: 'POST',
      url: `/bicicletas/${BICI}/recogida`,
      data: { estacionId: 'e-1' },
    });
  });

  it('entregar llama a POST /bicicletas/:id/entrega con la estación', async () => {
    const { pedir, api } = crearApi();

    const resultado = await api.entregar(BICI, 'e-2');

    expect(resultado.isRight()).toBe(true);
    expect(pedir).toHaveBeenCalledWith({
      method: 'POST',
      url: `/bicicletas/${BICI}/entrega`,
      data: { estacionId: 'e-2' },
    });
  });

  it('escapa el id de la bici en la ruta', async () => {
    const { pedir, api } = crearApi();

    await api.recoger('a/b', 'e-1');

    expect(pedir).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/bicicletas/a%2Fb/recogida' }),
    );
  });

  // Caja negra: una partición por cada código de error de E3-132.
  it.each([
    [404, 'BICICLETA_NO_ENCONTRADA', ErrorTraslado.biciNoEncontrada()],
    [409, 'BICICLETA_NO_DISPONIBLE', ErrorTraslado.biciNoDisponible()],
    [409, 'BICICLETA_NO_ANCLADA', ErrorTraslado.biciNoDisponible()],
    [409, 'BICICLETA_EN_OTRA_ESTACION', ErrorTraslado.biciNoDisponible()],
    [409, 'BICICLETA_NO_EN_TRANSITO', ErrorTraslado.biciNoEnTransito()],
    [404, 'ESTACION_NO_ENCONTRADA', ErrorTraslado.estacionNoEncontrada()],
    [409, 'ESTACION_DADA_DE_BAJA', ErrorTraslado.estacionNoEncontrada()],
    [409, 'ESTACION_LLENA', ErrorTraslado.estacionLlena()],
  ])(
    'traduce %i %s a su error de traslado',
    async (estado, codigo, esperado) => {
      const { pedir, api } = crearApi();
      pedir.mockRejectedValueOnce(new ErrorCiclohub(estado, codigo));

      const resultado = await api.entregar(BICI, 'e-2');

      expect(resultado.value).toEqual(esperado);
    },
  );

  it.each([
    ['un código desconocido', new ErrorCiclohub(403, 'ROL_NO_PERMITIDO')],
    ['un rechazo sin código', new ErrorCiclohub(400, null)],
  ])('con %s responde 503: no es un error de negocio', async (_caso, error) => {
    const { pedir, api } = crearApi();
    pedir.mockRejectedValueOnce(error);

    await expect(api.recoger(BICI, 'e-1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('deja pasar el 503 del cliente si CicloHub no está disponible', async () => {
    const { pedir, api } = crearApi();
    const noDisponible = new ServiceUnavailableException('caída');
    pedir.mockRejectedValueOnce(noDisponible);

    await expect(api.recoger(BICI, 'e-1')).rejects.toBe(noDisponible);
  });

  // Mata los mutantes de los textos: el log lleva el motivo para poder
  // diagnosticar la cuenta de la app, y la respuesta no lo enseña.
  it('con un rechazo desconocido deja el motivo en el log y responde sin detalles', async () => {
    const registrarError = jest.spyOn(Logger.prototype, 'error');
    const { pedir, api } = crearApi();
    pedir.mockRejectedValueOnce(new ErrorCiclohub(403, 'ROL_NO_PERMITIDO'));

    const error = await api
      .recoger(BICI, 'e-1')
      .catch((excepcion: unknown) => excepcion);

    expect(registrarError).toHaveBeenCalledWith(
      'CicloHub rechaza el traslado: CicloHub responde 403 ROL_NO_PERMITIDO',
    );
    expect((error as ServiceUnavailableException).message).toBe(
      'CicloHub no está disponible',
    );
  });
});
