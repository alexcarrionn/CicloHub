import { PlanGestor } from '../dominio/plan-gestor';
import { RepositorioPlanesEnMemoria } from '../infraestructura/repositorio-planes-en-memoria';
import { LimitesGestorImpl } from './limites-gestor-impl';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';

describe('LimitesGestorImpl', () => {
  it.each([
    { plan: PlanGestor.BASICO, maxEstaciones: 10, maxBicicletas: 100 },
    { plan: PlanGestor.PREMIUM, maxEstaciones: null, maxBicicletas: null },
  ])(
    'con el plan $plan: $maxEstaciones estaciones y $maxBicicletas bicis',
    async ({ plan, maxEstaciones, maxBicicletas }) => {
      const planes = new RepositorioPlanesEnMemoria();
      await planes.guardar(GESTOR_ID, plan);
      const limites = new LimitesGestorImpl(planes);

      await expect(limites.maxEstaciones(GESTOR_ID)).resolves.toBe(
        maxEstaciones,
      );
      await expect(limites.maxBicicletas(GESTOR_ID)).resolves.toBe(
        maxBicicletas,
      );
    },
  );

  it('aplica el Básico si el plan todavía no ha llegado', async () => {
    const limites = new LimitesGestorImpl(new RepositorioPlanesEnMemoria());

    await expect(limites.maxEstaciones(GESTOR_ID)).resolves.toBe(10);
    await expect(limites.maxBicicletas(GESTOR_ID)).resolves.toBe(100);
  });
});
