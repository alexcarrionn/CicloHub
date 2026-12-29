/** Puerto de las estaciones en las que está inscrito cada transportista. */
export abstract class RepositorioInscripciones {
  /** Los ids de sus estaciones. */
  abstract estacionesDe(transportistaId: string): Promise<string[]>;

  /** Solo se llama si no está inscrito. */
  abstract inscribir(
    transportistaId: string,
    estacionId: string,
  ): Promise<void>;

  /** Si no estaba inscrito, no hace nada. */
  abstract desinscribir(
    transportistaId: string,
    estacionId: string,
  ): Promise<void>;
}
