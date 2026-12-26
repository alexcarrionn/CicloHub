import { LimitesUso } from '../dominio/limites-uso';
import { RepositorioLimitesUso } from '../dominio/repositorio-limites-uso';

/** Implementación en memoria de los límites por gestor. */
export class RepositorioLimitesUsoEnMemoria extends RepositorioLimitesUso {
  private readonly limites = new Map<string, LimitesUso>();

  guardarSiNoExiste(gestorId: string, limites: LimitesUso): Promise<void> {
    if (!this.limites.has(gestorId)) {
      this.limites.set(gestorId, limites);
    }
    return Promise.resolve();
  }

  guardar(gestorId: string, limites: LimitesUso): Promise<void> {
    this.limites.set(gestorId, limites);
    return Promise.resolve();
  }

  findByGestor(gestorId: string): Promise<LimitesUso | null> {
    return Promise.resolve(this.limites.get(gestorId) ?? null);
  }
}
