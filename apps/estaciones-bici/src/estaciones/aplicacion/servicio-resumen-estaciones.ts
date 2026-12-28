import { Estacion } from '../dominio/estacion';

/** Resumen de lectura de una estación para mostrar su disponibilidad. */
export interface EstacionConDisponibilidad {
  readonly estacion: Estacion;
  readonly tieneHuecosLibres: boolean;
  readonly tieneBicisDisponibles: boolean;
}

/** Puerto de consulta del resumen de disponibilidad de estaciones. */
export abstract class ServicioResumenEstaciones {
  /**
   * Lista las estaciones activas de un gestor con disponibilidad actual.
   * El gestor debe proceder de la identidad autenticada.
   */
  abstract listar(gestorId: string): Promise<EstacionConDisponibilidad[]>;
}
