/** Puerto mínimo de Redis usado por la caché del catálogo de estaciones. */
export abstract class ClienteRedisPort {
  abstract get(clave: string): Promise<string | null>;
  abstract set(
    clave: string,
    valor: string,
    ttlSegundos: number,
  ): Promise<void>;
  abstract del(clave: string): Promise<void>;
}
