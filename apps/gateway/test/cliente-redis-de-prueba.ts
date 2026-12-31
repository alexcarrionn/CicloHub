import { ClienteRedisPort } from '../src/cache/cliente-redis.port';

/** Redis en memoria para las pruebas. Con `caido` a true, todo falla. */
export class ClienteRedisDePrueba extends ClienteRedisPort {
  readonly datos = new Map<string, string>();

  caido = false;

  get(clave: string): Promise<string | null> {
    return this.ejecutar(() => this.datos.get(clave) ?? null);
  }

  set(clave: string, valor: string, _ttlSegundos: number): Promise<void> {
    return this.ejecutar(() => {
      this.datos.set(clave, valor);
    });
  }

  del(clave: string): Promise<void> {
    return this.ejecutar(() => {
      this.datos.delete(clave);
    });
  }

  private ejecutar<T>(operacion: () => T): Promise<T> {
    return this.caido
      ? Promise.reject(new Error('Redis no disponible'))
      : Promise.resolve(operacion());
  }
}
