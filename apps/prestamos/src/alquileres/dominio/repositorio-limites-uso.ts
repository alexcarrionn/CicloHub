import { LimitesUso } from './limites-uso';

/** Puerto de lectura de la copia local de límites de cada gestor. */
export abstract class RepositorioLimitesUso {
  /** Si aún no hay copia, el gestor se considera sin límites configurados. */
  abstract findByGestor(gestorId: string): Promise<LimitesUso | null>;

  /** Inserta los valores iniciales solo si todavía no hay una proyección. */
  abstract guardarSiNoExiste(
    gestorId: string,
    limites: LimitesUso,
  ): Promise<void>;

  /** Sustituye la copia local con los límites de un evento reciente. */
  abstract guardar(gestorId: string, limites: LimitesUso): Promise<void>;
}
