import { LimitesUso } from './limites-uso';

/** Puerto de lectura de la copia local de límites de cada gestor. */
export abstract class RepositorioLimitesUso {
  /** Si aún no hay copia, el gestor se considera sin límites configurados. */
  abstract findByGestor(gestorId: string): Promise<LimitesUso | null>;
}
