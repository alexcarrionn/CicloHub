import { RepositorioEventosProcesadosEnMemoria } from '../../bicicletas/infraestructura/repositorio-eventos-procesados-en-memoria';
import { PlanGestor } from '../dominio/plan-gestor';
import { RepositorioPlanesEnMemoria } from '../infraestructura/repositorio-planes-en-memoria';
import { ServicioPlanesImpl } from './servicio-planes-impl';
import { RepositoriosPlanes, TransaccionPlanes } from './transaccion-planes';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const EVENTO = {
  idEvento: '738d85c8-e1bc-4b6c-9d97-a1599858d04a',
  tipo: 'GestorAutorizado',
  gestorId: GESTOR_ID,
  plan: PlanGestor.PREMIUM,
};

class TransaccionPlanesEnMemoria extends TransaccionPlanes {
  constructor(private readonly repositorios: RepositoriosPlanes) {
    super();
  }

  ejecutar<T>(
    trabajo: (repositorios: RepositoriosPlanes) => Promise<T>,
  ): Promise<T> {
    return trabajo(this.repositorios);
  }
}

describe('ServicioPlanesImpl', () => {
  let planes: RepositorioPlanesEnMemoria;
  let servicio: ServicioPlanesImpl;

  beforeEach(() => {
    planes = new RepositorioPlanesEnMemoria();
    servicio = new ServicioPlanesImpl(
      new TransaccionPlanesEnMemoria({
        planes,
        eventosProcesados: new RepositorioEventosProcesadosEnMemoria(),
      }),
    );
  });

  it('guarda el plan del gestor autorizado', async () => {
    await expect(servicio.registrarGestorAutorizado(EVENTO)).resolves.toBe(
      'REGISTRADO',
    );
    await expect(planes.buscar(GESTOR_ID)).resolves.toBe(PlanGestor.PREMIUM);
  });

  it('no vuelve a aplicar un evento repetido', async () => {
    await servicio.registrarGestorAutorizado(EVENTO);
    await planes.guardar(GESTOR_ID, PlanGestor.BASICO);

    await expect(servicio.registrarGestorAutorizado(EVENTO)).resolves.toBe(
      'REPETIDO',
    );
    await expect(planes.buscar(GESTOR_ID)).resolves.toBe(PlanGestor.BASICO);
  });
});
