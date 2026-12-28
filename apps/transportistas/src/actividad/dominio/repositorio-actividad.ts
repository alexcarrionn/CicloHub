import type { ActividadTransportista } from './actividad-transportista';

/**
 * Puerto para leer la actividad local del transportista. El almacenamiento
 * concreto no forma parte del dominio.
 */
export abstract class RepositorioActividad {
  /**
   * Devuelve la actividad del transportista. Si no tiene actividad, devuelve
   * listas vacías; si no se puede leer, lanza `ActividadNoDisponibleError`.
   */
  abstract obtenerDe(transportistaId: string): Promise<ActividadTransportista>;
}
