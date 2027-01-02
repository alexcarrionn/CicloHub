import { PlanGestor } from './plan-gestor';

/** Copia local del plan de cada gestor. El original lo tiene usuarios. */
export abstract class RepositorioPlanes {
  /** Guarda el plan del gestor. Si ya tenía uno, lo cambia. */
  abstract guardar(gestorId: string, plan: PlanGestor): Promise<void>;

  /** Plan del gestor, o `null` si todavía no ha llegado su evento. */
  abstract buscar(gestorId: string): Promise<PlanGestor | null>;
}
