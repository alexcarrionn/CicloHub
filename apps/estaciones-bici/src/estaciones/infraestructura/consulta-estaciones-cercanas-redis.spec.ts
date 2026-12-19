import { ConsultaEstacionesCercanasTypeorm } from './consulta-estaciones-cercanas-typeorm';
import { ConsultaEstacionesCercanasRedis } from './consulta-estaciones-cercanas-redis';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const CLAVE = `estaciones-bici:gestor:${GESTOR_ID}:estaciones`;
const CATALOGO = [
  {
    id: 'estacion-1',
    nombre: 'Calle Mayor',
    codigoPostal: '03001',
    latitud: 38.34,
    longitud: -0.48,
    capacidad: 10,
    estado: 'ACTIVA',
  },
];

describe('ConsultaEstacionesCercanasRedis (cache-aside)', () => {
  const get = jest.fn();
  const set = jest.fn();
  const del = jest.fn();
  const buscarCatalogoPorGestor = jest.fn();
  const contarBicicletasDisponibles = jest.fn();
  let consulta: ConsultaEstacionesCercanasRedis;

  beforeEach(() => {
    get.mockResolvedValue(null);
    set.mockResolvedValue(undefined);
    del.mockResolvedValue(undefined);
    buscarCatalogoPorGestor.mockResolvedValue(CATALOGO);
    contarBicicletasDisponibles.mockResolvedValue(new Map([['estacion-1', 2]]));
    consulta = new ConsultaEstacionesCercanasRedis(
      {
        buscarCatalogoPorGestor,
        contarBicicletasDisponibles,
      } as unknown as ConsultaEstacionesCercanasTypeorm,
      { get, set, del },
    );
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('carga PostgreSQL y guarda solo el catálogo con TTL de diez minutos', async () => {
    const resultado = await consulta.buscarCatalogoPorGestor(GESTOR_ID);

    expect(resultado).toEqual(CATALOGO);
    expect(buscarCatalogoPorGestor).toHaveBeenCalledWith(GESTOR_ID);
    expect(set).toHaveBeenCalledWith(CLAVE, JSON.stringify(CATALOGO), 600);
  });

  it('usa el catálogo cacheado pero consulta siempre la disponibilidad en PostgreSQL', async () => {
    get.mockResolvedValue(JSON.stringify(CATALOGO));

    const catalogo = await consulta.buscarCatalogoPorGestor(GESTOR_ID);
    const recuentos = await consulta.contarBicicletasDisponibles(GESTOR_ID, [
      'estacion-1',
    ]);

    expect(catalogo).toEqual(CATALOGO);
    expect(buscarCatalogoPorGestor).not.toHaveBeenCalled();
    expect(contarBicicletasDisponibles).toHaveBeenCalledWith(GESTOR_ID, [
      'estacion-1',
    ]);
    expect(recuentos.get('estacion-1')).toBe(2);
  });

  it('usa PostgreSQL cuando Redis falla al leer', async () => {
    get.mockRejectedValue(new Error('Redis no disponible'));

    const resultado = await consulta.buscarCatalogoPorGestor(GESTOR_ID);

    expect(resultado).toEqual(CATALOGO);
    expect(buscarCatalogoPorGestor).toHaveBeenCalledWith(GESTOR_ID);
  });

  it('descarta el contenido cacheado inválido y recarga PostgreSQL', async () => {
    get.mockResolvedValue('{dato inválido');

    const resultado = await consulta.buscarCatalogoPorGestor(GESTOR_ID);

    expect(resultado).toEqual(CATALOGO);
    expect(del).toHaveBeenCalledWith(CLAVE);
    expect(buscarCatalogoPorGestor).toHaveBeenCalledWith(GESTOR_ID);
  });

  it('invalida la clave asociada al gestor', async () => {
    await consulta.invalidarCatalogo(GESTOR_ID);

    expect(del).toHaveBeenCalledWith(CLAVE);
  });

  it('no falla si Redis no está disponible al invalidar', async () => {
    del.mockRejectedValue(new Error('Redis no disponible'));

    await expect(
      consulta.invalidarCatalogo(GESTOR_ID),
    ).resolves.toBeUndefined();
  });
});
