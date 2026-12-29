import { ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { RUTA_SALUD, SERVICIOS, urlServicio } from '@app/contratos';
import { ClienteRedisPort } from '../cache/cliente-redis.port';
import { GatewayModule } from '../gateway.module';
import { ClienteRedisDePrueba } from '../../test/cliente-redis-de-prueba';
import { SaludController } from './salud.controller';

describe('SaludController de la pasarela', () => {
  let controlador: SaludController;
  let fetchSimulado: jest.SpiedFunction<typeof fetch>;

  beforeEach(async () => {
    process.env.JWT_SECRET = 'secreto-solo-para-las-pruebas-de-la-pasarela';
    // Los microservicios no están en marcha: se sustituye fetch por un doble.
    fetchSimulado = jest.spyOn(global, 'fetch');
    const modulo = await Test.createTestingModule({
      imports: [GatewayModule],
    })
      .overrideProvider(ClienteRedisPort)
      .useValue(new ClienteRedisDePrueba())
      .compile();
    controlador = modulo.get(SaludController);
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;
    fetchSimulado.mockRestore();
  });

  it('GET /salud responde sin consultar a los microservicios', () => {
    expect(controlador.comprobar()).toEqual({
      servicio: 'gateway',
      estado: 'ok',
    });
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it('devuelve ok para todos los servicios cuando todos responden', async () => {
    fetchSimulado.mockImplementation(() =>
      Promise.resolve(new Response('{}', { status: 200 })),
    );

    const estados = await controlador.comprobarServicios();

    expect(estados).toEqual(
      Object.values(SERVICIOS).map((servicio) => ({
        servicio,
        estado: 'ok',
      })),
    );
    const llamadas = fetchSimulado.mock.calls.map(([url, opciones]) => ({
      url,
      conLimiteDeTiempo: opciones?.signal instanceof AbortSignal,
    }));
    expect(llamadas).toEqual(
      Object.values(SERVICIOS).map((servicio) => ({
        url: `${urlServicio(servicio)}/${RUTA_SALUD}`,
        conLimiteDeTiempo: true,
      })),
    );
  });

  it('lanza 503 si algún servicio no responde', async () => {
    const urlPrestamos = `${urlServicio(SERVICIOS.PRESTAMOS)}/${RUTA_SALUD}`;
    fetchSimulado.mockImplementation((url) =>
      url === urlPrestamos
        ? Promise.reject(new Error('The operation was aborted due to timeout'))
        : Promise.resolve(new Response('{}', { status: 200 })),
    );

    await expect(controlador.comprobarServicios()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('lanza 503 si algún servicio responde con error', async () => {
    fetchSimulado.mockImplementation(() =>
      Promise.resolve(new Response('', { status: 500 })),
    );

    await expect(controlador.comprobarServicios()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
