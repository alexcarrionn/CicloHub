import { CatalogoEnMemoria, MAYOR } from '../../../test/datos/estaciones';
import { ServicioDetalleEstacionImpl } from './servicio-detalle-estacion-impl';

const ACTIVIDAD = {
  estacionesInscritas: [MAYOR.id],
  bicisEnTransito: ['bici-en-transito-1'],
  traslados: [],
};

describe('ServicioDetalleEstacionImpl', () => {
  const consultar = jest.fn();
  let catalogo: CatalogoEnMemoria;
  let servicio: ServicioDetalleEstacionImpl;

  beforeEach(() => {
    consultar.mockResolvedValue(ACTIVIDAD);
    catalogo = new CatalogoEnMemoria();
    catalogo.anclajes.set(MAYOR.id, {
      estacionId: MAYOR.id,
      capacidad: MAYOR.capacidad,
      capacidadUtil: MAYOR.capacidad,
      anclajes: [
        {
          numero: 1,
          estado: 'OPERATIVO',
          bicicletaId: 'bici-estacion-1',
          bicicletaEstado: 'DISPONIBLE',
        },
      ],
    });
    servicio = new ServicioDetalleEstacionImpl(catalogo, { consultar });
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('combina la estación, sus anclajes y las bicis en tránsito del transportista', async () => {
    const detalle = await servicio.consultar('transportista-1', MAYOR.id);

    expect(detalle).toEqual({
      estacion: MAYOR,
      anclajes: {
        estacionId: MAYOR.id,
        capacidad: MAYOR.capacidad,
        capacidadUtil: MAYOR.capacidad,
        anclajes: [
          {
            numero: 1,
            estado: 'OPERATIVO',
            bicicletaId: 'bici-estacion-1',
            bicicletaEstado: 'DISPONIBLE',
          },
        ],
      },
      bicisEnTransito: ['bici-en-transito-1'],
    });
    expect(consultar).toHaveBeenCalledWith('transportista-1');
  });

  it('devuelve null si la estación no aparece en el catálogo del gestor', async () => {
    await expect(
      servicio.consultar('transportista-1', 'no-existe'),
    ).resolves.toBeNull();
  });

  it('devuelve null si CicloHub no encuentra los anclajes', async () => {
    catalogo.anclajes.clear();

    await expect(
      servicio.consultar('transportista-1', MAYOR.id),
    ).resolves.toBeNull();
  });
});
