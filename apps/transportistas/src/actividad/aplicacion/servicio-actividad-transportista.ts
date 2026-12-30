import type { ActividadTransportista } from '../dominio/actividad-transportista';

/** Puerto de consulta de la actividad del transportista autenticado. */
export abstract class ServicioActividadTransportista {
  /** Devuelve inscripciones, bicis en tránsito y traslados propios. */
  abstract consultar(transportistaId: string): Promise<ActividadTransportista>;
}
