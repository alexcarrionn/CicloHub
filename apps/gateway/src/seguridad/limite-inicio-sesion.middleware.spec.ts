import { HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  INTENTOS_POR_VENTANA,
  LimiteInicioSesionMiddleware,
  VENTANA_MS,
} from './limite-inicio-sesion.middleware';

const IP = '203.0.113.7';
const OTRA_IP = '203.0.113.8';

// Caja negra: valores límite de los intentos y de la ventana.
describe('LimiteInicioSesionMiddleware', () => {
  let middleware: LimiteInicioSesionMiddleware;

  /** Hace un intento y dice si ha pasado o con qué código se ha rechazado. */
  async function intentar(ip = IP): Promise<'pasa' | number> {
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

  async function gastarIntentos(veces = INTENTOS_POR_VENTANA): Promise<void> {
    await Promise.all(Array.from({ length: veces }, () => intentar()));
  }

  beforeEach(() => {
    jest.useFakeTimers();
    middleware = new LimiteInicioSesionMiddleware();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('deja pasar el último intento permitido y rechaza el siguiente', async () => {
    await gastarIntentos(INTENTOS_POR_VENTANA - 1);

    expect(await intentar()).toBe('pasa');
    expect(await intentar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('cuenta los intentos de cada IP por separado', async () => {
    await gastarIntentos();

    expect(await intentar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(await intentar(OTRA_IP)).toBe('pasa');
  });

  it('sigue rechazando justo antes de acabar la ventana', async () => {
    await gastarIntentos();

    jest.advanceTimersByTime(VENTANA_MS - 1);

    expect(await intentar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('vuelve a dejar pasar cuando acaba la ventana', async () => {
    await gastarIntentos();

    jest.advanceTimersByTime(VENTANA_MS);

    expect(await intentar()).toBe('pasa');
  });
});
