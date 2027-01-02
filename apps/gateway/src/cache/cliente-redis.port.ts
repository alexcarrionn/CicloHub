/** Lo que la pasarela necesita de Redis para su caché. */
export abstract class ClienteRedisPort {
  abstract get(clave: string): Promise<string | null>;
  abstract set(
    clave: string,
    valor: string,
    ttlSegundos: number,
  ): Promise<void>;
  abstract del(clave: string): Promise<void>;
}
