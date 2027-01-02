import { PlanGestor } from '../dominio/plan-gestor';

/** Campos del evento que hacen falta para guardar el plan. */
export interface GestorAutorizadoRecibido {
  idEvento: string;
  tipo: string;
  gestorId: string;
  plan: PlanGestor;
}

export type ResultadoRegistrarPlan = 'REGISTRADO' | 'REPETIDO';

/** Puerto para mantener la copia local del plan de cada gestor. */
export abstract class ServicioPlanes {
  /** Guarda el plan del gestor autorizado. Un evento repetido no cambia nada. */
  abstract registrarGestorAutorizado(
    evento: GestorAutorizadoRecibido,
  ): Promise<ResultadoRegistrarPlan>;
}
