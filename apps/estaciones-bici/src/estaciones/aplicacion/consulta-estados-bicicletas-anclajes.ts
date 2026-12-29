import { EstadoBici } from '../../bicicletas/dominio/estado-bici';

/** Consulta los estados de las bicis ancladas que pertenecen al gestor. */
export abstract class ConsultaEstadosBicicletasAnclajes {
  /**
   * Devuelve los estados de las bicicletas solicitadas que pertenecen al gestor.
   * Los ids que no se encuentren no aparecen en el mapa.
   */
  abstract buscarPorGestor(
    gestorId: string,
    bicicletaIds: readonly string[],
  ): Promise<ReadonlyMap<string, EstadoBici>>;
}
