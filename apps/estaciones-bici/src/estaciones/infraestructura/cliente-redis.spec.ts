import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';
import { ClienteRedis } from './cliente-redis';

jest.mock('redis', () => ({ createClient: jest.fn() }));

const clienteRedis = {
  on: jest.fn(),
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
    crearCliente.mockReturnValue(clienteRedis as unknown as RedisClientType);
    return new ClienteRedis({
      get: () => 'redis://redis-pruebas:6379',
    } as unknown as ConfigService);
  }

  beforeEach(() => {
    jest.resetAllMocks();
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

  it('crea el cliente con la URL configurada y escucha errores sin exponer datos', () => {
    const instancia = adaptador();
    const opciones = crearCliente.mock.calls[0][0] as unknown as {
      url: string;
      socket: {
        connectTimeout: number;
        reconnectStrategy: (reintentos: number) => number;
      };
    };

    expect(instancia).toBeInstanceOf(ClienteRedis);
    expect(opciones.url).toBe('redis://redis-pruebas:6379');
    expect(opciones.socket.connectTimeout).toBe(1000);
    expect(opciones.socket.reconnectStrategy(10)).toBe(2000);
    expect(clienteRedis.on).toHaveBeenCalledWith('error', expect.any(Function));
  });

  it('no intenta conectar durante las pruebas', async () => {
    const instancia = adaptador();

    await instancia.onModuleInit();

    expect(clienteRedis.connect).not.toHaveBeenCalled();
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

    await expect(instancia.onModuleInit()).resolves.toBeUndefined();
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
