import { Injectable, Logger } from '@nestjs/common';
import {
  ConsultaEstacionesCercanas,
  EstacionCatalogo,
} from '../aplicacion/consulta-estaciones-cercanas';
import { ClienteRedisPort } from './cliente-redis.port';
import { ConsultaEstacionesCercanasTypeorm } from './consulta-estaciones-cercanas-typeorm';
import { EstadoEstacion } from '../dominio/estado-estacion';

const PREFIJO_CLAVE_CATALOGO = 'estaciones-bici:gestor:';
const SUFIJO_CLAVE_CATALOGO = ':estaciones';
const TTL_CATALOGO_SEGUNDOS = 10 * 60;

/** Cache-aside del catálogo: los recuentos de bicis siempre son en vivo. */
@Injectable()
export class ConsultaEstacionesCercanasRedis extends ConsultaEstacionesCercanas {
  private readonly logger = new Logger(ConsultaEstacionesCercanasRedis.name);

  constructor(
    private readonly postgres: ConsultaEstacionesCercanasTypeorm,
    private readonly redis: ClienteRedisPort,
  ) {
    super();
  }

  async buscarCatalogoPorGestor(gestorId: string): Promise<EstacionCatalogo[]> {
    const clave = this.claveCatalogo(gestorId);
    try {
      const almacenado = await this.redis.get(clave);
      if (almacenado !== null) {
        const catalogo = this.deserializarCatalogo(almacenado);
        if (catalogo !== null) {
          return catalogo;
        }
        await this.redis.del(clave);
      }
    } catch {
      this.logger.warn('No se pudo leer el catálogo en Redis');
    }

    const catalogo = await this.postgres.buscarCatalogoPorGestor(gestorId);
    try {
      await this.redis.set(
        clave,
        JSON.stringify(catalogo),
        TTL_CATALOGO_SEGUNDOS,
      );
    } catch {
      this.logger.warn('No se pudo guardar el catálogo en Redis');
    }
    return catalogo;
  }

  contarBicicletasDisponibles(
    gestorId: string,
    estacionIds: string[],
  ): Promise<Map<string, number>> {
    return this.postgres.contarBicicletasDisponibles(gestorId, estacionIds);
  }

  async invalidarCatalogo(gestorId: string): Promise<void> {
    try {
      await this.redis.del(this.claveCatalogo(gestorId));
    } catch {
      this.logger.warn('No se pudo invalidar el catálogo en Redis');
    }
  }

  private claveCatalogo(gestorId: string): string {
    return `${PREFIJO_CLAVE_CATALOGO}${gestorId}${SUFIJO_CLAVE_CATALOGO}`;
  }

  private deserializarCatalogo(valor: string): EstacionCatalogo[] | null {
    try {
      const catalogo: unknown = JSON.parse(valor);
      if (
        !Array.isArray(catalogo) ||
        !catalogo.every((estacion) => this.esEstacionCatalogo(estacion))
      ) {
        return null;
      }
      return catalogo;
    } catch {
      return null;
    }
  }

  private esEstacionCatalogo(valor: unknown): valor is EstacionCatalogo {
    if (typeof valor !== 'object' || valor === null) {
      return false;
    }
    const estacion = valor as Record<string, unknown>;
    return (
      typeof estacion.id === 'string' &&
      typeof estacion.nombre === 'string' &&
      typeof estacion.codigoPostal === 'string' &&
      typeof estacion.latitud === 'number' &&
      Number.isFinite(estacion.latitud) &&
      typeof estacion.longitud === 'number' &&
      Number.isFinite(estacion.longitud) &&
      typeof estacion.capacidad === 'number' &&
      Object.values(EstadoEstacion).includes(estacion.estado as EstadoEstacion)
    );
  }
}
