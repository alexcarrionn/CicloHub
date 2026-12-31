import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';
import { ClienteRedis } from './cliente-redis';

jest.mock('redis', () => ({ createClient: jest.fn() }));

const manejadores = new Map<string, (...argumentos: unknown[]) => void>();

const registrarManejador = jest.fn(
  (evento: string, manejador: (...argumentos: unknown[]) => void) => {
    manejadores.set(evento, manejador);
  },
);

const clienteRedis = {
  on: registrarManejador,
  connect: jest.fn(),
  isOpen: false,
  isReady: true,
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  quit: jest.fn(),
  disconnect: jest.fn(),
};

describe('ClienteRedis', () => {
  const crearCliente = jest.mocked(createClient);
  const entornoOriginal = process.env.NODE_ENV;

  function adaptador(): ClienteRedis {
    const clienteRedisCreado = clienteRedis as unknown as ReturnType<
      typeof createClient
    >;
    crearCliente.mockReturnValue(clienteRedisCreado);
    return new ClienteRedis({
      get: () => 'redis://redis-pruebas:6379',
    } as unknown as ConfigService);
  }

  beforeEach(() => {
    jest.resetAllMocks();
    manejadores.clear();
    registrarManejador.mockImplementation((evento, manejador) => {
      manejadores.set(evento, manejador);
    });
    clienteRedis.isOpen = false;
    clienteRedis.isReady = true;
    clienteRedis.connect.mockResolvedValue(clienteRedis);
    clienteRedis.get.mockResolvedValue('valor');
    clienteRedis.set.mockResolvedValue('OK');
    clienteRedis.del.mockResolvedValue(1);
    clienteRedis.quit.mockResolvedValue('OK');
    clienteRedis.disconnect.mockResolvedValue(undefined);
    process.env.NODE_ENV = 'test';
  });

  afterAll(() => {
    if (entornoOriginal === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = entornoOriginal;
    }
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.resetAllMocks();
  });

  it('crea el cliente con la URL configurada y escucha errores sin exponer datos', () => {
    const instancia = adaptador();
    const opciones = crearCliente.mock.calls[0][0] as unknown as {
      url: string;
      socket: {
        connectTimeout: number;
        reconnectStrategy: (reintentos: number) => number;
      };
      commandOptions: { timeout: number; rejectInFlight: boolean };
    };

    expect(instancia).toBeInstanceOf(ClienteRedis);
    expect(opciones.url).toBe('redis://redis-pruebas:6379');
    expect(opciones.socket.connectTimeout).toBe(1000);
    expect(opciones.socket.reconnectStrategy(10)).toBe(2000);
    expect(opciones.commandOptions).toEqual({
      timeout: 500,
      rejectInFlight: true,
    });
    expect(clienteRedis.on).toHaveBeenCalledWith('error', expect.any(Function));
  });

  it('intenta conectar también en test usando el cliente simulado', async () => {
    const instancia = adaptador();

    await instancia.onModuleInit();

    expect(clienteRedis.connect).toHaveBeenCalledTimes(1);
  });

  it('inicia la conexión sin bloquear el arranque en un entorno normal', async () => {
    process.env.NODE_ENV = 'development';
    const instancia = adaptador();

    await instancia.onModuleInit();

    expect(clienteRedis.connect).toHaveBeenCalledTimes(1);
  });

  it('continúa el arranque cuando Redis rechaza la conexión inicial', async () => {
    process.env.NODE_ENV = 'development';
    clienteRedis.connect.mockRejectedValue(new Error('conexión rechazada'));
    const instancia = adaptador();
    const aviso = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    await expect(instancia.onModuleInit()).resolves.toBeUndefined();
    expect(aviso).toHaveBeenCalledTimes(1);
  });

  it('avisa una vez mientras Redis permanece desconectado', () => {
    const aviso = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    adaptador();

    manejadores.get('error')?.(new Error('conexión rechazada'));
    manejadores.get('error')?.(new Error('reintento fallido'));
    manejadores.get('error')?.(new Error('otro reintento fallido'));

    expect(aviso).toHaveBeenCalledTimes(1);
    expect(aviso).toHaveBeenCalledWith(
      'Redis no disponible; se consultará a los microservicios',
    );
  });

  it('avisa de la recuperación y vuelve a avisar en una nueva caída', () => {
    const aviso = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const recuperacion = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    adaptador();

    manejadores.get('error')?.(new Error('conexión rechazada'));
    manejadores.get('error')?.(new Error('reintento fallido'));
    manejadores.get('ready')?.();
    manejadores.get('ready')?.();
    manejadores.get('error')?.(new Error('nueva caída'));

    expect(aviso).toHaveBeenCalledTimes(2);
    expect(recuperacion).toHaveBeenCalledTimes(1);
    expect(recuperacion).toHaveBeenCalledWith(
      'Redis vuelve a estar disponible',
    );
  });

  it('no anuncia una recuperación si Redis nunca se había caído', () => {
    const recuperacion = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    adaptador();

    manejadores.get('ready')?.();

    expect(recuperacion).not.toHaveBeenCalled();
  });

  it('delega GET, SET con TTL y DEL en el cliente', async () => {
    const instancia = adaptador();

    await expect(instancia.get('clave')).resolves.toBe('valor');
    await instancia.set('clave', 'contenido', 600);
    await instancia.del('clave');

    expect(clienteRedis.get).toHaveBeenCalledWith('clave');
    expect(clienteRedis.set).toHaveBeenCalledWith('clave', 'contenido', {
      EX: 600,
    });
    expect(clienteRedis.del).toHaveBeenCalledWith('clave');
  });

  it('rechaza operaciones si el cliente no está listo', async () => {
    clienteRedis.isReady = false;
    const instancia = adaptador();

    await expect(instancia.get('clave')).rejects.toThrow('Redis no disponible');
    await expect(instancia.set('clave', 'dato', 600)).rejects.toThrow(
      'Redis no disponible',
    );
    await expect(instancia.del('clave')).rejects.toThrow('Redis no disponible');
  });

  it('cierra una conexión activa o desconecta una conexión pendiente', async () => {
    clienteRedis.isOpen = true;
    const listo = adaptador();

    await listo.onModuleDestroy();

    expect(clienteRedis.quit).toHaveBeenCalledTimes(1);

    clienteRedis.isReady = false;
    const pendiente = adaptador();
    await pendiente.onModuleDestroy();

    expect(clienteRedis.disconnect).toHaveBeenCalledTimes(1);
  });

  it('no intenta cerrar un cliente que nunca se abrió', async () => {
    clienteRedis.isReady = false;
    clienteRedis.isOpen = false;
    const instancia = adaptador();

    await instancia.onModuleDestroy();

    expect(clienteRedis.quit).not.toHaveBeenCalled();
    expect(clienteRedis.disconnect).not.toHaveBeenCalled();
  });
});
