import { HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  LimiteActivacionCuentasMiddleware,
  ACTIVACIONES_POR_VENTANA,
  VENTANA_ACTIVACIONES_MS,
} from './limite-activacion-cuentas.middleware';

const IP = '203.0.113.7';
const OTRA_IP = '203.0.113.8';

// Caja negra: valores límite de los intentos de activación y de la ventana.
describe('LimiteActivacionCuentasMiddleware', () => {
  let middleware: LimiteActivacionCuentasMiddleware;

  /** Intenta activar una cuenta y dice si ha pasado o con qué código se ha rechazado. */
  async function activar(ip = IP): Promise<'pasa' | number> {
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

  async function gastarActivaciones(
    veces = ACTIVACIONES_POR_VENTANA,
  ): Promise<void> {
    await Promise.all(Array.from({ length: veces }, () => activar()));
  }

  beforeEach(() => {
    jest.useFakeTimers();
    middleware = new LimiteActivacionCuentasMiddleware();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('deja pasar el último intento permitido y rechaza la siguiente', async () => {
    await gastarActivaciones(ACTIVACIONES_POR_VENTANA - 1);

    expect(await activar()).toBe('pasa');
    expect(await activar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('cuenta los intentos de cada IP por separado', async () => {
    await gastarActivaciones();

    expect(await activar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(await activar(OTRA_IP)).toBe('pasa');
  });

  it('sigue rechazando justo antes de acabar la ventana', async () => {
    await gastarActivaciones();

    jest.advanceTimersByTime(VENTANA_ACTIVACIONES_MS - 1);

    expect(await activar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('vuelve a dejar pasar cuando acaba la ventana', async () => {
    await gastarActivaciones();

    jest.advanceTimersByTime(VENTANA_ACTIVACIONES_MS);

    expect(await activar()).toBe('pasa');
  });
});
