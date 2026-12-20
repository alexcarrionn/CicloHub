import { ClienteRedisPort } from '../src/estaciones/infraestructura/cliente-redis.port';

/** Sustituto de Redis para montar los módulos de prueba sin conexión externa. */
export class ClienteRedisDePrueba extends ClienteRedisPort {
  get(_clave: string): Promise<string | null> {
    return Promise.resolve(null);
  }

  set(_clave: string, _valor: string, _ttlSegundos: number): Promise<void> {
    return Promise.resolve();
  }

  del(_clave: string): Promise<void> {
    return Promise.resolve();
  }
}
