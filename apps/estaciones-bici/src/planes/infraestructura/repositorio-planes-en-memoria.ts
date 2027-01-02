import { PlanGestor } from '../dominio/plan-gestor';
import { RepositorioPlanes } from '../dominio/repositorio-planes';

/** Para las pruebas que no usan PostgreSQL. */
export class RepositorioPlanesEnMemoria extends RepositorioPlanes {
  private readonly planes = new Map<string, PlanGestor>();

  guardar(gestorId: string, plan: PlanGestor): Promise<void> {
    this.planes.set(gestorId, plan);
    return Promise.resolve();
  }

  buscar(gestorId: string): Promise<PlanGestor | null> {
    return Promise.resolve(this.planes.get(gestorId) ?? null);
  }
}
