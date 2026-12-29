import { Logger } from '@nestjs/common';
import { CacheEstaciones } from './cache-estaciones';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const CLAVE = `gateway:gestor:${GESTOR_ID}:estaciones`;

// Caja blanca: cada operación, bien y con Redis fallando.
describe('CacheEstaciones', () => {
  const redis = { get: jest.fn(), set: jest.fn(), del: jest.fn() };
  const cache = new CacheEstaciones(redis);
  let aviso: jest.SpiedFunction<Logger['warn']>;

  beforeEach(() => {
    jest.resetAllMocks();
    aviso = jest.spyOn(Logger.prototype, 'warn').mockReturnValue(undefined);
  });

  afterEach(() => {
    aviso.mockRestore();
  });

  it('lee, guarda 10 minutos y borra con la clave del gestor', async () => {
    redis.get.mockResolvedValue('[]');

    await expect(cache.leer(GESTOR_ID)).resolves.toBe('[]');
    await cache.guardar(GESTOR_ID, '[]');
    await cache.borrar(GESTOR_ID);

    expect(redis.get).toHaveBeenCalledWith(CLAVE);
    expect(redis.set).toHaveBeenCalledWith(CLAVE, '[]', 600);
    expect(redis.del).toHaveBeenCalledWith(CLAVE);
    expect(aviso).not.toHaveBeenCalled();
  });

  it.each([new Error('Redis no disponible'), 'un fallo que no es Error'])(
    'si Redis falla, avisa y no lanza (%s)',
    async (fallo) => {
      redis.get.mockRejectedValue(fallo);
      redis.set.mockRejectedValue(fallo);
      redis.del.mockRejectedValue(fallo);

      await expect(cache.leer(GESTOR_ID)).resolves.toBeNull();
      await expect(cache.guardar(GESTOR_ID, '[]')).resolves.toBeUndefined();
      await expect(cache.borrar(GESTOR_ID)).resolves.toBeUndefined();

      expect(aviso).toHaveBeenCalledTimes(3);
    },
  );
});
