import { Logger } from '@nestjs/common';
import { CacheEstaciones } from './cache-estaciones';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const CLAVE = `gateway:gestor:${GESTOR_ID}:estaciones`;

// Caja blanca: cada operación, bien y con Redis fallando.
describe('CacheEstaciones', () => {
  const redis = { get: jest.fn(), set: jest.fn(), del: jest.fn() };
  let cache: CacheEstaciones;
  let aviso: jest.SpiedFunction<Logger['warn']>;

  beforeEach(() => {
    jest.resetAllMocks();
    cache = new CacheEstaciones(redis);
    aviso = jest.spyOn(Logger.prototype, 'warn').mockReturnValue(undefined);
  });

  afterEach(() => {
    aviso.mockRestore();
  });

  it('lee, guarda 10 minutos y borra con la clave del gestor', async () => {
    redis.get.mockResolvedValue('[]');

    await expect(cache.leer(GESTOR_ID)).resolves.toBe('[]');
    await cache.guardar(GESTOR_ID, '[]', cache.version(GESTOR_ID));
    await cache.borrar(GESTOR_ID);

    expect(redis.get).toHaveBeenCalledWith(CLAVE);
    expect(redis.set).toHaveBeenCalledWith(CLAVE, '[]', 600);
    expect(redis.del).toHaveBeenCalledWith(CLAVE);
    expect(aviso).not.toHaveBeenCalled();
  });

  it('no guarda un listado pedido antes de borrar la caché', async () => {
    const version = cache.version(GESTOR_ID);
    await cache.borrar(GESTOR_ID);

    await cache.guardar(GESTOR_ID, '[]', version);

    expect(redis.set).not.toHaveBeenCalled();
  });

  it('vuelve a guardar un listado pedido después de borrar la caché', async () => {
    await cache.borrar(GESTOR_ID);

    await cache.guardar(GESTOR_ID, '[]', cache.version(GESTOR_ID));

    expect(redis.set).toHaveBeenCalledWith(CLAVE, '[]', 600);
  });

  it('guarda aunque se haya borrado la caché de otro gestor', async () => {
    const version = cache.version(GESTOR_ID);
    await cache.borrar(OTRO_GESTOR_ID);

    await cache.guardar(GESTOR_ID, '[]', version);

    expect(redis.set).toHaveBeenCalledWith(CLAVE, '[]', 600);
  });

  it.each([
    [new Error('Redis no disponible'), 'Redis no disponible'],
    ['un fallo que no es Error', 'error desconocido'],
  ])('si Redis falla, avisa y no lanza (%s)', async (fallo, motivo) => {
    redis.get.mockRejectedValue(fallo);
    redis.set.mockRejectedValue(fallo);
    redis.del.mockRejectedValue(fallo);

    await expect(cache.leer(GESTOR_ID)).resolves.toBeNull();
    await expect(
      cache.guardar(GESTOR_ID, '[]', cache.version(GESTOR_ID)),
    ).resolves.toBeUndefined();
    await expect(cache.borrar(GESTOR_ID)).resolves.toBeUndefined();

    expect(aviso.mock.calls).toEqual([
      [`No se ha podido leer la caché: ${motivo}`],
      [`No se ha podido guardar la caché: ${motivo}`],
      [`No se ha podido borrar la caché: ${motivo}`],
    ]);
  });
});
