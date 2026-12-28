import {
  CAMION,
  CAMPUS,
  CatalogoEnMemoria,
  MAYOR,
} from '../../../test/datos/estaciones';
import { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';
import { RepositorioInscripciones } from '../dominio/repositorio-inscripciones';
import { ServicioEstacionesImpl } from './servicio-estaciones-impl';

const LUCIA = 'transportista-1';
const MARCOS = 'transportista-2';

class RepositorioInscripcionesEnMemoria extends RepositorioInscripciones {
  readonly guardadas: [string, string][] = [];

  estacionesDe(transportistaId: string): Promise<string[]> {
    return Promise.resolve(
      this.guardadas
        .filter(([id]) => id === transportistaId)
        .map(([, estacionId]) => estacionId),
    );
  }

  inscribir(transportistaId: string, estacionId: string): Promise<void> {
    this.guardadas.push([transportistaId, estacionId]);
    return Promise.resolve();
  }

  desinscribir(transportistaId: string, estacionId: string): Promise<void> {
    const indice = this.guardadas.findIndex(
      ([id, estacion]) => id === transportistaId && estacion === estacionId,
    );
    if (indice >= 0) this.guardadas.splice(indice, 1);
    return Promise.resolve();
  }
}

describe('ServicioEstacionesImpl', () => {
  let inscripciones: RepositorioInscripcionesEnMemoria;
  let servicio: ServicioEstacionesImpl;

  beforeEach(() => {
    inscripciones = new RepositorioInscripcionesEnMemoria();
    servicio = new ServicioEstacionesImpl(
      new CatalogoEnMemoria(),
      inscripciones,
    );
  });

  it('lista las estaciones que coinciden, con las suyas aparte', async () => {
    await servicio.inscribir(LUCIA, MAYOR.id);
    await servicio.inscribir(MARCOS, CAMION.id);

    const listado = await servicio.listar(LUCIA, 'plaza');

    expect(listado.inscritas).toEqual([MAYOR]);
    expect(listado.otras).toEqual([CAMION]);
  });

  // Caja blanca de inscribir(): dos decisiones, tres caminos.
  describe('inscribir', () => {
    it('guarda la inscripción', async () => {
      const resultado = await servicio.inscribir(LUCIA, CAMPUS.id);

      expect(resultado.isRight()).toBe(true);
      expect(inscripciones.guardadas).toEqual([[LUCIA, CAMPUS.id]]);
    });

    it('si ya estaba inscrito, no la guarda otra vez', async () => {
      await servicio.inscribir(LUCIA, CAMPUS.id);

      const resultado = await servicio.inscribir(LUCIA, CAMPUS.id);

      expect(resultado.isRight()).toBe(true);
      expect(inscripciones.guardadas).toHaveLength(1);
    });

    it('si la estación no está en CicloHub, no guarda nada', async () => {
      const resultado = await servicio.inscribir(LUCIA, 'no-existe');

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(EstacionNoEncontradaError);
      expect(inscripciones.guardadas).toEqual([]);
    });
  });

  it('desinscribe solo a quien lo pide', async () => {
    await servicio.inscribir(LUCIA, MAYOR.id);
    await servicio.inscribir(MARCOS, MAYOR.id);

    await servicio.desinscribir(LUCIA, MAYOR.id);

    await expect(servicio.estaInscrito(LUCIA, MAYOR.id)).resolves.toBe(false);
    await expect(servicio.estaInscrito(MARCOS, MAYOR.id)).resolves.toBe(true);
  });
});
