import { Either } from '@app/shared';
import { IncidenciaYaRegistradaError } from './errores/incidencia-ya-registrada.error';
import { Incidencia } from './incidencia';

/**
 * Puerto del almacén de incidencias (lado de escritura). Con Event Sourcing
 * no se guardan filas: se añaden los eventos nuevos del agregado a su stream.
 */
export abstract class RepositorioIncidencias {
  /**
   * Guarda los eventos pendientes de la incidencia. Si la incidencia es nueva
   * y ya existe otra con el mismo id, devuelve `IncidenciaYaRegistradaError`
   * sin guardar nada.
   */
  abstract guardar(
    incidencia: Incidencia,
  ): Promise<Either<IncidenciaYaRegistradaError, void>>;

  /** Rehidrata la incidencia a partir de sus eventos, o `null` si no existe. */
  abstract buscarPorId(id: string): Promise<Incidencia | null>;
}
