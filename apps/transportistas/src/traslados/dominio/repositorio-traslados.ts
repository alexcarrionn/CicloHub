import type { BiciEnTransito } from './bici-en-transito';
import type { Traslado } from './traslado';

/**
 * Puerto de los datos propios del front que guarda json-server: bicis en
 * tránsito y traslados. La inscripción la comprueba `EstacionInscritaGuard`
 * (E3-89) antes de llegar aquí.
 */
export abstract class RepositorioTraslados {
  /** Las bicis que el transportista ha recogido y no ha dejado todavía. */
  abstract bicisEnTransitoDe(
    transportistaId: string,
  ): Promise<BiciEnTransito[]>;

  /**
   * Apunta una bici recién recogida en la lista del transportista. Si seguía
   * en la lista de otro (por un fallo anterior), la quita de ahí: solo la
   * puede dejar quien la ha recogido el último.
   */
  abstract guardarRecogida(bici: BiciEnTransito): Promise<void>;

  /** Guarda el traslado y saca la bici de la lista de bicis en tránsito. */
  abstract guardarEntrega(traslado: Traslado): Promise<void>;
}
