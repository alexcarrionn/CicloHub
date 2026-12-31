import { Repository } from 'typeorm';
import { EstadoBici } from '../../bicicletas/dominio/estado-bici';
import { BicicletaEntity } from '../../bicicletas/infraestructura/bicicleta.entity';
import { ConsultaEstadosBicicletasAnclajesTypeorm } from './consulta-estados-bicicletas-anclajes-typeorm';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const BICICLETA_ID = 'b1d3c0a2-7e4f-4b8a-9c6d-1e2f3a4b5c6d';

describe('ConsultaEstadosBicicletasAnclajesTypeorm', () => {
  const seleccionar = jest.fn();
  const filtrarGestor = jest.fn();
  const filtrarIds = jest.fn();
  const obtenerFilas = jest.fn();
  const constructorConsulta = jest.fn();
  const constructorFilas = {
    select: seleccionar,
    where: filtrarGestor,
    andWhere: filtrarIds,
    getMany: obtenerFilas,
  };
  let adaptador: ConsultaEstadosBicicletasAnclajesTypeorm;

  beforeEach(() => {
    seleccionar.mockReturnValue(constructorFilas);
    filtrarGestor.mockReturnValue(constructorFilas);
    filtrarIds.mockReturnValue(constructorFilas);
    constructorConsulta.mockReturnValue(constructorFilas);
    adaptador = new ConsultaEstadosBicicletasAnclajesTypeorm({
      createQueryBuilder: constructorConsulta,
    } as unknown as Repository<BicicletaEntity>);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('no consulta PostgreSQL si no hay bicis en los anclajes', async () => {
    const estados = await adaptador.buscarPorGestor(GESTOR_ID, []);

    expect(estados).toEqual(new Map());
    expect(constructorConsulta).not.toHaveBeenCalled();
  });

  it('filtra por gestor e ids únicos y devuelve los estados por bicicleta', async () => {
    obtenerFilas.mockResolvedValue([
      { id: BICICLETA_ID, estado: EstadoBici.DISPONIBLE },
    ]);

    const estados = await adaptador.buscarPorGestor(GESTOR_ID, [
      BICICLETA_ID,
      BICICLETA_ID,
    ]);

    expect(constructorConsulta).toHaveBeenCalledWith('bicicleta');
    expect(seleccionar).toHaveBeenCalledWith([
      'bicicleta.id',
      'bicicleta.estado',
    ]);
    expect(filtrarGestor).toHaveBeenCalledWith(
      'bicicleta.gestorId = :gestorId',
      { gestorId: GESTOR_ID },
    );
    expect(filtrarIds).toHaveBeenCalledWith(
      'bicicleta.id IN (:...bicicletaIds)',
      { bicicletaIds: [BICICLETA_ID] },
    );
    expect(estados).toEqual(new Map([[BICICLETA_ID, EstadoBici.DISPONIBLE]]));
  });
});
