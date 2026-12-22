import type { ActividadTransportista } from './actividad-transportista';

/**
 * Puerto para leer la actividad de un transportista. La app la guarda en
 * json-server, pero el dominio no lo sabe: en las pruebas se sustituye por
 * una implementación en memoria.
 */
export abstract class RepositorioActividad {
  /**
   * Devuelve la actividad del transportista. Si no tiene nada, devuelve las
   * listas vacías. Si no se puede leer, lanza `ActividadNoDisponibleError`.
   */
  abstract obtenerDe(transportistaId: string): Promise<ActividadTransportista>;
}
