import { EstadoEstacion } from '../dominio/estado-estacion';

/** Datos estables de una estación que se pueden mantener en caché. */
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

  /** Lee siempre de PostgreSQL para no cachear disponibilidad de bicis. */
  abstract contarBicicletasDisponibles(
    gestorId: string,
    estacionIds: string[],
  ): Promise<Map<string, number>>;

  /** Invalida los datos estáticos del gestor después de una escritura. */
  abstract invalidarCatalogo(gestorId: string): Promise<void>;
}
