import { Injectable, Logger } from '@nestjs/common';
import { ClienteRedisPort } from './cliente-redis.port';

/** Caducidad del listado: 10 minutos. */
export const TTL_ESTACIONES_SEGUNDOS = 600;

/**
 * Listado de estaciones de cada gestor en Redis (cache-aside). Un fallo de
 * Redis se registra y no llega a quien llama: la caché nunca es obligatoria.
 */
@Injectable()
export class CacheEstaciones {
  private readonly logger = new Logger(CacheEstaciones.name);

  /** Veces que se ha borrado el listado de cada gestor. */
  private readonly borrados = new Map<string, number>();

  constructor(private readonly redis: ClienteRedisPort) {}

  /**
   * Versión actual del listado. Se pide antes de consultar al microservicio y
   * se pasa a `guardar`. Está en memoria: vale para una sola pasarela.
   */
  version(gestorId: string): number {
    return this.borrados.get(gestorId) ?? 0;
  }

  /** El JSON guardado, o `null` si no está o Redis no responde. */
  async leer(gestorId: string): Promise<string | null> {
    try {
      return await this.redis.get(CacheEstaciones.clave(gestorId));
    } catch (error) {
      this.registrarFallo('leer', error);
      return null;
    }
  }

  /** No guarda si el listado se ha borrado desde `version`: sería el viejo. */
  async guardar(
    gestorId: string,
    listado: string,
    version: number,
  ): Promise<void> {
    if (version !== this.version(gestorId)) {
      return;
    }
    try {
      await this.redis.set(
        CacheEstaciones.clave(gestorId),
        listado,
        TTL_ESTACIONES_SEGUNDOS,
      );
    } catch (error) {
      this.registrarFallo('guardar', error);
    }
  }

  async borrar(gestorId: string): Promise<void> {
    // Stryker disable next-line ArithmeticOperator: equivalente, basta con que la versión cambie
    this.borrados.set(gestorId, this.version(gestorId) + 1);
    try {
      await this.redis.del(CacheEstaciones.clave(gestorId));
    } catch (error) {
      this.registrarFallo('borrar', error);
    }
  }

  private static clave(gestorId: string): string {
    return `gateway:gestor:${gestorId}:estaciones`;
  }

  private registrarFallo(operacion: string, error: unknown): void {
    const motivo = error instanceof Error ? error.message : 'error desconocido';
    this.logger.warn(`No se ha podido ${operacion} la caché: ${motivo}`);
  }
}
