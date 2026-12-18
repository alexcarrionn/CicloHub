import { LimitesGestor } from '../aplicacion/limites-gestor';

/** Máximo de bicicletas del plan Básico, según el enunciado. */
const MAX_BICICLETAS_BASICO = 100;

/**
 * PROVISIONAL: trata a todos los gestores como si tuvieran el plan Básico,
 * hasta que el equipo decida cómo llega el plan a este servicio.
 */
export class LimitesGestorProvisional extends LimitesGestor {
  maxBicicletas(): Promise<number | null> {
    return Promise.resolve(MAX_BICICLETAS_BASICO);
  }
}
