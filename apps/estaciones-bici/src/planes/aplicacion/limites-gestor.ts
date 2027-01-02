/** Puerto para saber los límites que el plan pone a cada gestor. */
export abstract class LimitesGestor {
  /** Máximo de estaciones del gestor, o `null` si no tiene límite. */
  abstract maxEstaciones(gestorId: string): Promise<number | null>;

  /** Máximo de bicicletas del gestor, o `null` si no tiene límite. */
  abstract maxBicicletas(gestorId: string): Promise<number | null>;
}
