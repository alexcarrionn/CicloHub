/** Planes que puede tener un gestor. */
export enum PlanGestor {
  BASICO = 'BASICO',
  PREMIUM = 'PREMIUM',
}

/** Máximos de un plan. `null` es sin límite. */
export interface LimitesPlan {
  maxEstaciones: number | null;
  maxBicicletas: number | null;
}

export const MAX_ESTACIONES_BASICO = 10;
export const MAX_BICICLETAS_BASICO = 100;

export const LIMITES_POR_PLAN: Record<PlanGestor, LimitesPlan> = {
  [PlanGestor.BASICO]: {
    maxEstaciones: MAX_ESTACIONES_BASICO,
    maxBicicletas: MAX_BICICLETAS_BASICO,
  },
  [PlanGestor.PREMIUM]: { maxEstaciones: null, maxBicicletas: null },
};
