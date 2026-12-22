import { EventEmitter } from 'node:events';
import { HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  ACTIVACIONES_FALLIDAS_POR_VENTANA,
  LimiteActivacionCuentasMiddleware,
  VENTANA_ACTIVACIONES_MS,
} from './limite-activacion-cuentas.middleware';

const IP = '203.0.113.7';
const OTRA_IP = '203.0.113.8';

// Caja negra: valores límite de los intentos fallidos y de la ventana. Las
// activaciones correctas no cuentan.
describe('LimiteActivacionCuentasMiddleware', () => {
  let middleware: LimiteActivacionCuentasMiddleware;

  /**
   * Intenta activar una cuenta. Si pasa el límite, `usuarios` responde con
   * `estadoUsuarios` y la respuesta termina (evento `finish`), que es cuando
   * la librería descuenta las correctas. Devuelve 'pasa' o el código con que
   * la pasarela la ha rechazado.
   */
  async function activar(
    estadoUsuarios: number = HttpStatus.BAD_REQUEST,
    ip = IP,
  ): Promise<'pasa' | number> {
    const next = jest.fn();
    const status = jest.fn().mockReturnThis();
    const req = { ip, headers: {}, app: { get: () => false } };
    const res = Object.assign(new EventEmitter(), {
      statusCode: HttpStatus.OK,
      setHeader: jest.fn(),
      send: jest.fn(),
      status,
    });

    await middleware.use(
      req as unknown as Request,
      res as unknown as Response,
      next,
    );

    if (next.mock.calls.length === 0) {
      return (status.mock.calls as [number][])[0][0];
    }
    res.statusCode = estadoUsuarios;
    res.emit('finish');
    // El descuento se hace en una promesa: se deja que termine.
    await new Promise(setImmediate);
    return 'pasa';
  }

  /**
   * Hace `veces` activaciones una detrás de otra. Van en serie a propósito:
   * una correcta solo se descuenta al terminar, y a la vez contarían todas.
   */
  async function activarEnSerie(
    veces: number,
    estadoUsuarios: number = HttpStatus.BAD_REQUEST,
  ): Promise<void> {
    await Array.from({ length: veces }).reduce<Promise<unknown>>(
      (anterior) => anterior.then(() => activar(estadoUsuarios)),
      Promise.resolve(),
    );
  }

  /** Hace `veces` activaciones seguidas que `usuarios` rechaza. */
  function fallar(veces = ACTIVACIONES_FALLIDAS_POR_VENTANA): Promise<void> {
    return activarEnSerie(veces);
  }

  beforeEach(() => {
    // Solo se simula Date: setImmediate tiene que seguir funcionando.
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    middleware = new LimiteActivacionCuentasMiddleware();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('deja pasar el último intento fallido permitido y rechaza el siguiente', async () => {
    await fallar(ACTIVACIONES_FALLIDAS_POR_VENTANA - 1);

    expect(await activar()).toBe('pasa');
    expect(await activar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('no cuenta las activaciones correctas: pasan más que el límite', async () => {
    await activarEnSerie(ACTIVACIONES_FALLIDAS_POR_VENTANA, HttpStatus.CREATED);

    expect(await activar(HttpStatus.CREATED)).toBe('pasa');
  });

  it('las correctas no gastan el margen de los fallos', async () => {
    await activar(HttpStatus.CREATED);
    await fallar(ACTIVACIONES_FALLIDAS_POR_VENTANA - 1);

    expect(await activar()).toBe('pasa');
    expect(await activar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('cuenta los intentos de cada IP por separado', async () => {
    await fallar();

    expect(await activar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(await activar(HttpStatus.BAD_REQUEST, OTRA_IP)).toBe('pasa');
  });

  it('sigue rechazando justo antes de acabar la ventana', async () => {
    await fallar();

    jest.advanceTimersByTime(VENTANA_ACTIVACIONES_MS - 1);

    expect(await activar()).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('vuelve a dejar pasar cuando acaba la ventana', async () => {
    await fallar();

    jest.advanceTimersByTime(VENTANA_ACTIVACIONES_MS);

    expect(await activar()).toBe('pasa');
  });
});
