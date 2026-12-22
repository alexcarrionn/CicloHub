import { DatoObligatorioError } from '../dominio/errores/dato-obligatorio.error';
import { DescripcionNoValidaError } from '../dominio/errores/descripcion-no-valida.error';
import { EstadoIncidencia } from '../dominio/estado-incidencia';
import { RepositorioIncidenciasEnMemoria } from '../infraestructura/repositorio-incidencias-en-memoria';
import { idIncidenciaDeAveria } from './id-incidencia';
import { AveriaRecibida } from './servicio-incidencias';
import { ServicioIncidenciasImpl } from './servicio-incidencias-impl';

const AVERIA: AveriaRecibida = {
  idEvento: '0b7c1f9a-3d2e-4f5a-8b6c-7d8e9f0a1b2c',
  ocurridoEn: new Date('2026-12-21T10:00:00.000Z'),
  datos: {
    gestorId: 'gestor-1',
    bicicletaId: 'bici-1',
    estacionId: 'estacion-1',
    usuarioId: 'usuario-1',
    descripcion: 'La rueda está pinchada',
  },
};

describe('ServicioIncidenciasImpl', () => {
  let repositorio: RepositorioIncidenciasEnMemoria;
  let servicio: ServicioIncidenciasImpl;

  beforeEach(() => {
    repositorio = new RepositorioIncidenciasEnMemoria();
    servicio = new ServicioIncidenciasImpl(repositorio);
  });

  it('abre y guarda la incidencia de la avería, ABIERTA y con el gestor de la bici', async () => {
    const resultado = await servicio.registrarAveria(AVERIA);

    expect(resultado.isRight()).toBe(true);
    expect(resultado.value).toBe('CREADA');
    const id = idIncidenciaDeAveria(AVERIA.idEvento).value;
    const guardada = await repositorio.buscarPorId(id);
    expect(guardada?.estado).toBe(EstadoIncidencia.ABIERTA);
    expect(guardada?.gestorId).toBe('gestor-1');
    expect(guardada?.bicicletaId).toBe('bici-1');
    expect(guardada?.descripcion).toBe('La rueda está pinchada');
    expect(guardada?.creadaEn).toEqual(AVERIA.ocurridoEn);
  });

  it('si la misma avería llega dos veces, solo crea una incidencia', async () => {
    await servicio.registrarAveria(AVERIA);

    const segunda = await servicio.registrarAveria(AVERIA);

    expect(segunda.isRight()).toBe(true);
    expect(segunda.value).toBe('YA_REGISTRADA');
    expect(repositorio.todosLosEventos()).toHaveLength(1);
  });

  it('dos averías distintas abren dos incidencias', async () => {
    await servicio.registrarAveria(AVERIA);

    const otra = await servicio.registrarAveria({
      ...AVERIA,
      idEvento: '1c8d2a0b-4e3f-4a6b-9c7d-8e9f0a1b2c3d',
    });

    expect(otra.value).toBe('CREADA');
    expect(repositorio.todosLosEventos()).toHaveLength(2);
  });

  it('no guarda nada si faltan datos de la avería', async () => {
    const resultado = await servicio.registrarAveria({
      ...AVERIA,
      datos: { ...AVERIA.datos, gestorId: '' },
    });

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(DatoObligatorioError);
    expect(repositorio.todosLosEventos()).toEqual([]);
  });

  it('no guarda nada si la descripción no es válida', async () => {
    const resultado = await servicio.registrarAveria({
      ...AVERIA,
      datos: { ...AVERIA.datos, descripcion: '' },
    });

    expect(resultado.value).toBeInstanceOf(DescripcionNoValidaError);
    expect(repositorio.todosLosEventos()).toEqual([]);
  });
});
