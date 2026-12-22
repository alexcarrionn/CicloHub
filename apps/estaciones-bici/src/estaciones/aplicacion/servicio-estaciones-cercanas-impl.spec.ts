import { CoordenadasNoValidasError } from '../dominio/errores/coordenadas-no-validas.error';
import { ServicioEstacionesCercanasImpl } from './servicio-estaciones-cercanas-impl';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';

function estacion(
  id: string,
  latitud: number,
  longitud = 0,
): {
  id: string;
  nombre: string;
  codigoPostal: string;
  latitud: number;
  longitud: number;
  capacidad: number;
  estado: string;
} {
  return {
    id,
    nombre: `Estación ${id}`,
    codigoPostal: '30001',
    latitud,
    longitud,
    capacidad: 10,
    estado: 'ACTIVA',
  };
}

describe('ServicioEstacionesCercanasImpl (caminos básicos y límites)', () => {
  const buscarCatalogoPorGestor = jest.fn();
  const contarBicicletasDisponibles = jest.fn();
  let servicio: ServicioEstacionesCercanasImpl;

  beforeEach(() => {
    buscarCatalogoPorGestor.mockResolvedValue([
      estacion('mas-lejana', 0.01),
      estacion('cercana', 0.002),
      estacion('media', 0.005),
    ]);
    contarBicicletasDisponibles.mockResolvedValue(
      new Map([
        ['cercana', 2],
        ['media', 1],
      ]),
    );
    servicio = new ServicioEstacionesCercanasImpl({
      buscarCatalogoPorGestor,
      contarBicicletasDisponibles,
      invalidarCatalogo: jest.fn(),
    });
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('no devuelve las estaciones dadas de baja aunque estén cerca (E3-109)', async () => {
    buscarCatalogoPorGestor.mockResolvedValue([
      { ...estacion('dada-de-baja', 0.001), estado: 'BAJA' },
      estacion('cercana', 0.002),
    ]);

    const resultado = await servicio.buscar({
      gestorId: GESTOR_ID,
      latitud: 0,
      longitud: 0,
    });

    expect(
      (resultado.value as { id: string }[]).map((cercana) => cercana.id),
    ).toEqual(['cercana']);
    expect(contarBicicletasDisponibles).toHaveBeenCalledWith(GESTOR_ID, [
      'cercana',
    ]);
  });

  it('filtra por el gestor, aplica un kilómetro por defecto y ordena por distancia', async () => {
    const resultado = await servicio.buscar({
      gestorId: GESTOR_ID,
      latitud: 0,
      longitud: 0,
    });

    expect(resultado.isRight()).toBe(true);
    expect(buscarCatalogoPorGestor).toHaveBeenCalledWith(GESTOR_ID);
    expect(contarBicicletasDisponibles).toHaveBeenCalledWith(GESTOR_ID, [
      'cercana',
      'media',
    ]);
    expect(resultado.value).toMatchObject([
      { id: 'cercana', bicicletasDisponibles: 2 },
      { id: 'media', bicicletasDisponibles: 1 },
    ]);
    expect(
      (resultado.value as { distanciaMetros: number }[])[0].distanciaMetros,
    ).toBeLessThan(
      (resultado.value as { distanciaMetros: number }[])[1].distanciaMetros,
    );
  });

  it('usa el radio personalizado en kilómetros', async () => {
    const resultado = await servicio.buscar({
      gestorId: GESTOR_ID,
      latitud: 0,
      longitud: 0,
      radioKm: 3,
    });

    expect(resultado.isRight()).toBe(true);
    expect(resultado.value).toHaveLength(3);
    expect(contarBicicletasDisponibles).toHaveBeenCalledWith(GESTOR_ID, [
      'cercana',
      'media',
      'mas-lejana',
    ]);
  });

  it('devuelve una lista vacía y no consulta recuentos si no hay estaciones cercanas', async () => {
    buscarCatalogoPorGestor.mockResolvedValue([estacion('lejana', 0.02)]);

    const resultado = await servicio.buscar({
      gestorId: GESTOR_ID,
      latitud: 0,
      longitud: 0,
    });

    expect(resultado.isRight()).toBe(true);
    expect(resultado.value).toEqual([]);
    expect(contarBicicletasDisponibles).not.toHaveBeenCalled();
  });

  it('rechaza coordenadas inválidas antes de consultar el catálogo', async () => {
    const resultado = await servicio.buscar({
      gestorId: GESTOR_ID,
      latitud: 90.1,
      longitud: 0,
    });

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(CoordenadasNoValidasError);
    expect(buscarCatalogoPorGestor).not.toHaveBeenCalled();
    expect(contarBicicletasDisponibles).not.toHaveBeenCalled();
  });
});
