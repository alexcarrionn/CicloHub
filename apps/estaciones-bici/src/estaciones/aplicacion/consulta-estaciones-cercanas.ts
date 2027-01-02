import { EstadoEstacion } from '../dominio/estado-estacion';

/** Datos estables de una estación: no cambian con los alquileres. */
export interface EstacionCatalogo {
  id: string;
  nombre: string;
  codigoPostal: string;
  latitud: number;
  longitud: number;
  capacidad: number;
  estado: EstadoEstacion;
}

/** Puerto de consulta para estaciones próximas y disponibilidad actual. */
export abstract class ConsultaEstacionesCercanas {
  /** Catálogo estático del gestor; nunca incluye anclajes ni bicis. */
  abstract buscarCatalogoPorGestor(
    gestorId: string,
  ): Promise<EstacionCatalogo[]>;

  /** Bicis disponibles ahora mismo en cada estación. */
  abstract contarBicicletasDisponibles(
    gestorId: string,
    estacionIds: string[],
  ): Promise<Map<string, number>>;
}
