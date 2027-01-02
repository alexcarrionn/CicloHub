import { Injectable } from '@nestjs/common';
import {
  LIMITES_POR_PLAN,
  LimitesPlan,
  PlanGestor,
} from '../dominio/plan-gestor';
import { RepositorioPlanes } from '../dominio/repositorio-planes';
import { LimitesGestor } from './limites-gestor';

/** Saca los límites de la copia local del plan. */
@Injectable()
export class LimitesGestorImpl extends LimitesGestor {
  constructor(private readonly planes: RepositorioPlanes) {
    super();
  }

  async maxEstaciones(gestorId: string): Promise<number | null> {
    return (await this.limites(gestorId)).maxEstaciones;
  }

  async maxBicicletas(gestorId: string): Promise<number | null> {
    return (await this.limites(gestorId)).maxBicicletas;
  }

  /**
   * Si el plan todavía no ha llegado se aplica el Básico: así nadie se salta
   * los máximos mientras llega el evento.
   */
  private async limites(gestorId: string): Promise<LimitesPlan> {
    const plan = await this.planes.buscar(gestorId);
    return LIMITES_POR_PLAN[plan ?? PlanGestor.BASICO];
  }
}
