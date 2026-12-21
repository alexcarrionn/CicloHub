import { UniqueEntityID } from '@app/shared';
import { IncidenciaYaRegistradaError } from '../dominio/errores/incidencia-ya-registrada.error';
import { Incidencia } from '../dominio/incidencia';
import { RepositorioIncidenciasEnMemoria } from './repositorio-incidencias-en-memoria';

const ID = UniqueEntityID.create('6f1c2d3e-4b5a-5c6d-8e7f-0a1b2c3d4e5f');

function nueva(): Incidencia {
  const resultado = Incidencia.abrirPorAveria(
    ID,
    {
      gestorId: 'gestor-1',
      bicicletaId: 'bici-1',
      estacionId: 'estacion-1',
      usuarioId: 'usuario-1',
      descripcion: 'Freno roto',
    },
    new Date('2026-12-21T10:00:00.000Z'),
  );
  if (resultado.isLeft()) throw new Error(resultado.value.errorMessage);
  return resultado.value;
}

describe('RepositorioIncidenciasEnMemoria', () => {
  let repositorio: RepositorioIncidenciasEnMemoria;

  beforeEach(() => {
    repositorio = new RepositorioIncidenciasEnMemoria();
  });

  it('guarda los cambios pendientes y los marca como guardados', async () => {
    const incidencia = nueva();

    const resultado = await repositorio.guardar(incidencia);

    expect(resultado.isRight()).toBe(true);
    expect(incidencia.version).toBe(1);
    expect(incidencia.cambiosPendientes()).toEqual([]);
    expect((await repositorio.buscarPorId(ID.value))?.version).toBe(1);
  });

  it('devuelve null si la incidencia no existe', async () => {
    expect(await repositorio.buscarPorId(ID.value)).toBeNull();
  });

  it('no guarda una incidencia nueva con un id que ya existe', async () => {
    await repositorio.guardar(nueva());
    const repetida = nueva();

    const resultado = await repositorio.guardar(repetida);

    expect(resultado.value).toBeInstanceOf(IncidenciaYaRegistradaError);
    expect((resultado.value as IncidenciaYaRegistradaError).errorMessage).toBe(
      'La incidencia ya estaba registrada',
    );
    expect(repetida.version).toBe(0);
    expect(repositorio.todosLosEventos()).toHaveLength(1);
  });

  it('lanza un error si la versión no coincide con la guardada', async () => {
    const incidencia = nueva();
    await repositorio.guardar(incidencia);
    // Simula una copia que cree que el stream tiene 2 eventos y no 1.
    const desfasada = Incidencia.rehidratar(ID, repositorio.todosLosEventos());
    desfasada.marcarCambiosGuardados();
    Object.assign(desfasada, { versionGuardada: 2 });

    await expect(repositorio.guardar(desfasada)).rejects.toThrow(
      `Conflicto de versión en la incidencia ${ID.value}`,
    );
  });
});
