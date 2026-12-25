import { LimitesUso } from '../dominio/limites-uso';
import { RepositorioLimitesUso } from '../dominio/repositorio-limites-uso';

/** Implementación en memoria de los límites por gestor. */
export class RepositorioLimitesUsoEnMemoria extends RepositorioLimitesUso {
  private readonly limites = new Map<string, LimitesUso>();

  guardar(gestorId: string, limites: LimitesUso): void {
    this.limites.set(gestorId, limites);
  }

  findByGestor(gestorId: string): Promise<LimitesUso | null> {
    return Promise.resolve(this.limites.get(gestorId) ?? null);
  }
}
