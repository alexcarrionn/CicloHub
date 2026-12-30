import type { DatosGraficas } from '../dominio/datos-graficas';

/** Puerto de consulta de los datos de las gráficas del transportista. */
export abstract class ServicioGraficas {
  /**
   * Devuelve los traslados mensuales y la ocupación de sus estaciones
   * inscritas. La ocupación es `null` si CicloHub no está disponible.
   */
  abstract consultar(transportistaId: string): Promise<DatosGraficas>;
}
