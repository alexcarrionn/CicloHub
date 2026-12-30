import { ActividadNoDisponibleError } from '../dominio/actividad-no-disponible.error';
import { ServicioActividadTransportistaImpl } from './servicio-actividad-transportista-impl';

const ACTIVIDAD = {
  estacionesInscritas: ['estacion-1'],
  bicisEnTransito: [
    {
      bicicletaId: 'bici-1',
      estacionOrigenId: 'estacion-1',
      recogidaEn: new Date('2026-12-20T09:00:00.000Z'),
    },
  ],
  traslados: [],
};

describe('ServicioActividadTransportistaImpl', () => {
  const obtenerDe = jest.fn();
  const servicio = new ServicioActividadTransportistaImpl({
    obtenerDe,
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('consulta únicamente la actividad del transportista de la sesión', async () => {
    obtenerDe.mockResolvedValue(ACTIVIDAD);

    await expect(servicio.consultar('transportista-1')).resolves.toBe(
      ACTIVIDAD,
    );

    expect(obtenerDe).toHaveBeenCalledTimes(1);
    expect(obtenerDe).toHaveBeenCalledWith('transportista-1');
  });

  it('propaga el fallo de lectura para que la página responda no disponible', async () => {
    const error = new ActividadNoDisponibleError();
    obtenerDe.mockRejectedValue(error);

    await expect(servicio.consultar('transportista-1')).rejects.toBe(error);
  });
});
