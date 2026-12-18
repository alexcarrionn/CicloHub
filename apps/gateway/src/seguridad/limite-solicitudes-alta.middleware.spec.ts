import { HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  LimiteSolicitudesAltaMiddleware,
  SOLICITUDES_POR_VENTANA,
  VENTANA_SOLICITUDES_MS,
} from './limite-solicitudes-alta.middleware';

const IP = '203.0.113.7';
const OTRA_IP = '203.0.113.8';

// Caja negra: valores límite de las solicitudes y de la ventana.
describe('LimiteSolicitudesAltaMiddleware', () => {
  let middleware: LimiteSolicitudesAltaMiddleware;

  /** Envía una solicitud y dice si ha pasado o con qué código se ha rechazado. */
  async function solicitar(ip = IP): Promise<'pasa' | number> {
    const next = jest.fn();
    const status = jest.fn().mockReturnThis();
    const req = { ip, headers: {}, app: { get: () => false } };
    const res = { setHeader: jest.fn(), send: jest.fn(), status };

    await middleware.use(
      req as unknown as Request,
      res as unknown as Response,
      next,
    );

    if (next.mock.calls.length > 0) return 'pasa';
    return (status.mock.calls as [number][])[0][0];
  }

  async function gastarSolicitudes(
    veces = SOLICITUDES_POR_VENTANA,
  ): Promise<void> {
    await Promise.all(Array.from({ length: veces }, () => solicitar()));
  }

  beforeEach(() => {
    jest.useFakeTimers();
    middleware = new LimiteSolicitudesAltaMiddleware();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('deja pasar la última solicitud permitida y rechaza la siguiente', async () => {
    await gastarSolicitudes(SOLICITUDES_POR_VENTANA - 1);

    expect(await solicitar()).toBe('pasa');
    expect(await solicitar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('cuenta las solicitudes de cada IP por separado', async () => {
    await gastarSolicitudes();

    expect(await solicitar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(await solicitar(OTRA_IP)).toBe('pasa');
  });

  it('sigue rechazando justo antes de acabar la ventana', async () => {
    await gastarSolicitudes();

    jest.advanceTimersByTime(VENTANA_SOLICITUDES_MS - 1);

    expect(await solicitar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('vuelve a dejar pasar cuando acaba la ventana', async () => {
    await gastarSolicitudes();

    jest.advanceTimersByTime(VENTANA_SOLICITUDES_MS);

    expect(await solicitar()).toBe('pasa');
  });
});
