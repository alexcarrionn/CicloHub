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

  /** Apunta una bici recién recogida en la lista del transportista. */
  abstract guardarRecogida(bici: BiciEnTransito): Promise<void>;

  /** Guarda el traslado y saca la bici de la lista de bicis en tránsito. */
  abstract guardarEntrega(traslado: Traslado): Promise<void>;
}
