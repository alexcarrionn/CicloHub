import { Logger } from '@nestjs/common';
import {
  AllStreamSubscription,
  KurrentDBClient,
} from '@kurrent/kurrentdb-client';
import { ProyectorIncidencias } from '../aplicacion/proyector-incidencias';
import { IncidenciaCreadaEvent } from '../dominio/eventos/incidencia-creada.event';
import { TipoIncidencia } from '../dominio/tipo-incidencia';
import { EventosIncidenciaMapper } from './eventos-incidencia.mapper';
import { SuscripcionIncidenciasKurrentDb } from './suscripcion-incidencias-kurrentdb';

/** Suscripción falsa: el test decide cuándo termina la lectura y cómo. */
class SuscripcionFalsa {
  readonly unsubscribe = jest.fn(() => {
    this.terminar();
    return Promise.resolve();
  });

  /** Lo que entrega a `forEach` antes de quedarse esperando. */
  entregas: { event?: { type: string; data: unknown } }[] = [];

  private terminar!: () => void;

  private fallar!: (error: Error) => void;

  private readonly lectura = new Promise<void>((resolve, reject) => {
    this.terminar = resolve;
    this.fallar = reject;
  });

  async forEach(
    manejador: (entrega: {
      event?: { type: string; data: unknown };
    }) => Promise<void> | undefined,
  ): Promise<void> {
    // Una detrás de otra, como el Readable real: cada entrega espera a la
    // anterior encadenando las promesas.
    await this.entregas.reduce<Promise<void>>(
      (anterior, entrega) => anterior.then(() => manejador(entrega)),
      Promise.resolve(),
    );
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
  let entregasDeLaSiguiente: SuscripcionFalsa['entregas'];
  let proyector: { proyectar: jest.Mock; vaciar: jest.Mock };
  let servicio: SuscripcionIncidenciasKurrentDb;

  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    suscripciones = [];
    entregasDeLaSiguiente = [];
    const cliente = {
      subscribeToAll: jest.fn(() => {
        const suscripcion = new SuscripcionFalsa();
        suscripcion.entregas = entregasDeLaSiguiente;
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

  describe('lectura de eventos', () => {
    const creada = (id: string) =>
      new IncidenciaCreadaEvent(
        id,
        TipoIncidencia.AVERIA,
        'gestor-1',
        'bici-1',
        'estacion-1',
        'usuario-1',
        'Freno roto',
        new Date('2026-12-21T10:00:00.000Z'),
      );
    const guardado = (id: string) => {
      const { type, data } = EventosIncidenciaMapper.aPersistencia(creada(id));
      return { event: { type, data } };
    };

    // Caja blanca: las dos ramas del operador condicional de `leer`.
    it('proyecta en orden los eventos leídos y se salta las entregas sin evento', async () => {
      entregasDeLaSiguiente = [guardado('i-1'), {}, guardado('i-2')];

      servicio.onApplicationBootstrap();
      await vaciarPromesas();

      expect(proyector.proyectar.mock.calls).toEqual([
        [creada('i-1')],
        [creada('i-2')],
      ]);
    });

    it('si la proyección falla, cancela la suscripción y reintenta', async () => {
      proyector.proyectar.mockRejectedValueOnce(new Error('Mongo caído'));
      entregasDeLaSiguiente = [guardado('i-1')];

      servicio.onApplicationBootstrap();
      await vaciarPromesas();
      jest.advanceTimersByTime(ESPERA_REINTENTO_MS);

      expect(suscripciones[0].unsubscribe).toHaveBeenCalledTimes(1);
      expect(suscripciones).toHaveLength(2);
    });
  });

  it('si no puede cancelar la suscripción caída, lo avisa y reintenta igual', async () => {
    const aviso = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    servicio.onApplicationBootstrap();
    suscripciones[0].unsubscribe.mockRejectedValueOnce(new Error('cerrada'));
    suscripciones[0].terminarConError();
    await vaciarPromesas();
    jest.advanceTimersByTime(ESPERA_REINTENTO_MS);

    expect(aviso).toHaveBeenCalledWith(
      'No se ha podido cancelar la suscripción',
      expect.any(Error),
    );
    expect(suscripciones).toHaveLength(2);
  });
});
