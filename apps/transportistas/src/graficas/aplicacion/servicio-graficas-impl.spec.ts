import { ServiceUnavailableException } from '@nestjs/common';
import { ACTIVIDAD_VACIA, traslado } from '../../../test/datos/actividad';
import { CAMION, CAMPUS, MAYOR } from '../../../test/datos/estaciones';
import type { ActividadTransportista } from '../../actividad/dominio/actividad-transportista';
import { ActividadNoDisponibleError } from '../../actividad/dominio/actividad-no-disponible.error';
import type { ServicioActividadTransportista } from '../../actividad/aplicacion/servicio-actividad-transportista';
import type { ServicioEstaciones } from '../../estaciones/aplicacion/servicio-estaciones';
import type { AnclajesEstacion } from '../../estaciones/dominio/anclajes-estacion';
import type { CatalogoEstaciones } from '../../estaciones/dominio/catalogo-estaciones';
import { ListadoEstaciones } from '../../estaciones/dominio/listado-estaciones';
import { ServicioGraficasImpl } from './servicio-graficas-impl';

const ANCLAJES_MAYOR: AnclajesEstacion = {
  estacionId: MAYOR.id,
  capacidad: MAYOR.capacidad,
  capacidadUtil: MAYOR.capacidad - 1,
  anclajes: [
    {
      numero: 1,
      estado: 'OPERATIVO',
      bicicletaId: 'bici-1',
      bicicletaEstado: 'DISPONIBLE',
    },
    {
      numero: 2,
      estado: 'OPERATIVO',
      bicicletaId: 'bici-2',
      bicicletaEstado: 'ALQUILADA',
    },
    {
      numero: 3,
      estado: 'OPERATIVO',
      bicicletaId: null,
      bicicletaEstado: null,
    },
    {
      numero: 4,
      estado: 'AVERIADO',
      bicicletaId: null,
      bicicletaEstado: null,
    },
  ],
};

const ACTIVIDAD: ActividadTransportista = {
  ...ACTIVIDAD_VACIA,
  estacionesInscritas: [MAYOR.id],
  traslados: [
    traslado('2026-10-31T23:30:00Z'),
    traslado('2026-12-01T10:00:00Z'),
  ],
};

describe('ServicioGraficasImpl', () => {
  let consultarActividad: jest.Mock;
  let listarEstaciones: jest.Mock;
  let consultarAnclajes: jest.Mock;
  let servicio: ServicioGraficasImpl;

  beforeEach(() => {
    consultarActividad = jest.fn().mockResolvedValue(ACTIVIDAD);
    listarEstaciones = jest.fn().mockResolvedValue(
      ListadoEstaciones.crear([CAMPUS, CAMION, MAYOR], [MAYOR.id]),
    );
    consultarAnclajes = jest.fn().mockResolvedValue(ANCLAJES_MAYOR);
    const actividad: ServicioActividadTransportista = {
      consultar: consultarActividad,
    };
    const estaciones = {
      listar: listarEstaciones,
    } as unknown as ServicioEstaciones;
    const catalogo = {
      consultarAnclajes,
    } as unknown as CatalogoEstaciones;
    servicio = new ServicioGraficasImpl(actividad, estaciones, catalogo);
  });

  it('combina los traslados mensuales y la ocupación de las estaciones inscritas', async () => {
    const datos = await servicio.consultar('transportista-1');

    expect(datos).toEqual({
      trasladosPorMes: [
        { mes: '2026-11', total: 1 },
        { mes: '2026-12', total: 1 },
      ],
      ocupacion: { bicicletas: 2, huecosLibres: 1 },
    });
    expect(consultarActividad).toHaveBeenCalledWith('transportista-1');
    expect(listarEstaciones).toHaveBeenCalledWith('transportista-1', '');
    expect(consultarAnclajes).toHaveBeenCalledTimes(1);
    expect(consultarAnclajes).toHaveBeenCalledWith(MAYOR.id);
  });

  it('no consulta anclajes de estaciones ajenas ni de inscripciones sin estación activa', async () => {
    listarEstaciones.mockResolvedValue(
      ListadoEstaciones.crear([CAMPUS, MAYOR], [CAMPUS.id, CAMION.id]),
    );

    const datos = await servicio.consultar('transportista-1');

    expect(datos.ocupacion).toEqual({ bicicletas: 0, huecosLibres: 0 });
    expect(consultarAnclajes).not.toHaveBeenCalled();
  });

  it('si falla el catálogo de CicloHub conserva los traslados y omite la ocupación', async () => {
    listarEstaciones.mockRejectedValue(new ServiceUnavailableException());

    const datos = await servicio.consultar('transportista-1');

    expect(datos.trasladosPorMes).toEqual([
      { mes: '2026-11', total: 1 },
      { mes: '2026-12', total: 1 },
    ]);
    expect(datos.ocupacion).toBeNull();
  });

  it('si falla una consulta de anclajes conserva los traslados y omite la ocupación', async () => {
    consultarAnclajes.mockRejectedValue(new ServiceUnavailableException());

    const datos = await servicio.consultar('transportista-1');

    expect(datos.trasladosPorMes).toHaveLength(2);
    expect(datos.ocupacion).toBeNull();
  });

  it('si falta una estación inscrita en CicloHub devuelve la ocupación como no disponible', async () => {
    listarEstaciones.mockResolvedValue(
      ListadoEstaciones.crear([CAMPUS, MAYOR], [CAMPUS.id, MAYOR.id]),
    );
    consultarAnclajes.mockImplementation((estacionId: string) =>
      Promise.resolve(estacionId === MAYOR.id ? ANCLAJES_MAYOR : null),
    );

    const datos = await servicio.consultar('transportista-1');

    expect(datos.ocupacion).toBeNull();
  });

  it('propaga el fallo al leer la actividad del transportista', async () => {
    consultarActividad.mockRejectedValue(new ActividadNoDisponibleError());

    await expect(servicio.consultar('transportista-1')).rejects.toBeInstanceOf(
      ActividadNoDisponibleError,
    );
  });

  it('no oculta un error inesperado de CicloHub', async () => {
    const fallo = new Error('fallo inesperado');
    consultarAnclajes.mockRejectedValue(fallo);

    await expect(servicio.consultar('transportista-1')).rejects.toBe(fallo);
  });
});
