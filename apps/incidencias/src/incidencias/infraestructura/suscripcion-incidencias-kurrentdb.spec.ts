import { Logger } from '@nestjs/common';
import {
  AllStreamSubscription,
  KurrentDBClient,
} from '@kurrent/kurrentdb-client';
import { ProyectorIncidencias } from '../aplicacion/proyector-incidencias';
import { SuscripcionIncidenciasKurrentDb } from './suscripcion-incidencias-kurrentdb';

/** Suscripción falsa: el test decide cuándo termina la lectura y cómo. */
class SuscripcionFalsa {
  readonly unsubscribe = jest.fn(() => {
    this.terminar();
    return Promise.resolve();
  });

  private terminar!: () => void;

  private fallar!: (error: Error) => void;

  private readonly lectura = new Promise<void>((resolve, reject) => {
    this.terminar = resolve;
    this.fallar = reject;
  });

  forEach(): Promise<void> {
    return this.lectura;
  }

  terminarSinError(): void {
    this.terminar();
  }

  terminarConError(): void {
    this.fallar(new Error('conexión perdida'));
  }
}

const ESPERA_REINTENTO_MS = 5000;

/** Deja que se resuelvan las promesas pendientes. */
const vaciarPromesas = () =>
  new Promise<void>((resolve) => {
    setImmediate(resolve);
  });

describe('SuscripcionIncidenciasKurrentDb', () => {
  let suscripciones: SuscripcionFalsa[];
  let proyector: { proyectar: jest.Mock; vaciar: jest.Mock };
  let servicio: SuscripcionIncidenciasKurrentDb;

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    suscripciones = [];
    const cliente = {
      subscribeToAll: jest.fn(() => {
        const suscripcion = new SuscripcionFalsa();
        suscripciones.push(suscripcion);
        return suscripcion as unknown as AllStreamSubscription;
      }),
    };
    proyector = {
      proyectar: jest.fn(),
      vaciar: jest.fn(() => Promise.resolve()),
    };
    servicio = new SuscripcionIncidenciasKurrentDb(
      cliente as unknown as KurrentDBClient,
      proyector as unknown as ProyectorIncidencias,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it.each([
    ['falla', (s: SuscripcionFalsa) => s.terminarConError()],
    ['termina sin error', (s: SuscripcionFalsa) => s.terminarSinError()],
  ])(
    'si la suscripción %s, la cancela y abre otra pasado el tiempo de espera',
    async (_caso, terminar) => {
      servicio.onApplicationBootstrap();
      terminar(suscripciones[0]);
      await vaciarPromesas();

      expect(suscripciones[0].unsubscribe).toHaveBeenCalledTimes(1);
      jest.advanceTimersByTime(ESPERA_REINTENTO_MS - 1);
      expect(suscripciones).toHaveLength(1);
      jest.advanceTimersByTime(1);
      expect(suscripciones).toHaveLength(2);
    },
  );

  it('al parar el servicio cancela la suscripción y no vuelve a abrir otra', async () => {
    servicio.onApplicationBootstrap();
    await servicio.onModuleDestroy();
    jest.advanceTimersByTime(ESPERA_REINTENTO_MS);

    expect(suscripciones[0].unsubscribe).toHaveBeenCalledTimes(1);
    expect(suscripciones).toHaveLength(1);
  });

  it('reconstruir cancela la suscripción, vacía la vista y abre solo una nueva', async () => {
    servicio.onApplicationBootstrap();
    await servicio.reconstruir();
    jest.advanceTimersByTime(ESPERA_REINTENTO_MS);

    expect(suscripciones[0].unsubscribe).toHaveBeenCalledTimes(1);
    expect(proyector.vaciar).toHaveBeenCalledTimes(1);
    expect(suscripciones).toHaveLength(2);
  });

  it('si para durante la espera del reintento, no abre otra suscripción', async () => {
    servicio.onApplicationBootstrap();
    suscripciones[0].terminarConError();
    await vaciarPromesas();
    await servicio.onModuleDestroy();
    jest.advanceTimersByTime(ESPERA_REINTENTO_MS);

    expect(suscripciones).toHaveLength(1);
  });
});
