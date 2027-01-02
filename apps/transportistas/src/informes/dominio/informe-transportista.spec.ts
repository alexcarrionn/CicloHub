import {
  ACTIVIDAD_CON_DATOS,
  ACTIVIDAD_VACIA,
  FECHA_INFORME,
  TRANSPORTISTA,
  traslado,
} from '../../../test/datos/actividad';
import type { ActividadTransportista } from '../../actividad/dominio/actividad-transportista';
import { CAMPUS, MAYOR } from '../../../test/datos/estaciones';
import type { Estacion } from '../../estaciones/dominio/estacion';
import { InformeTransportista } from './informe-transportista';

function informeCon(actividad: ActividadTransportista): InformeTransportista {
  return InformeTransportista.crear({
    transportista: TRANSPORTISTA,
    actividad,
    generadoEn: FECHA_INFORME,
  });
}

describe('InformeTransportista', () => {
  it('expone el transportista, la fecha y lo que ha hecho', () => {
    const informe = informeCon(ACTIVIDAD_CON_DATOS);

    expect(informe.transportista).toEqual(TRANSPORTISTA);
    expect(informe.generadoEn).toBe(FECHA_INFORME);
    expect(informe.estacionesInscritas).toEqual([
      'estacion-norte',
      'estacion-sur',
    ]);
    expect(informe.bicisEnTransito).toEqual(['bici-9']);
    expect(informe.totalTraslados).toBe(3);
    expect(informe.sinActividad).toBe(false);
  });

  it('sin actividad deja los apartados vacíos o a cero', () => {
    const informe = informeCon(ACTIVIDAD_VACIA);

    expect(informe.estacionesInscritas).toEqual([]);
    expect(informe.bicisEnTransito).toEqual([]);
    expect(informe.totalTraslados).toBe(0);
    expect(informe.trasladosPorMes).toEqual([]);
    expect(informe.sinActividad).toBe(true);
  });

  it.each([
    ['solo inscripciones', { ...ACTIVIDAD_VACIA, estacionesInscritas: ['e'] }],
    [
      'solo bicis en tránsito',
      {
        ...ACTIVIDAD_VACIA,
        bicisEnTransito: [
          {
            bicicletaId: 'b',
            estacionOrigenId: 'e',
            recogidaEn: FECHA_INFORME,
          },
        ],
      },
    ],
    [
      'solo traslados',
      { ...ACTIVIDAD_VACIA, traslados: [traslado('2026-12-01T10:00:00Z')] },
    ],
  ])('con %s ya tiene actividad', (_caso, actividad) => {
    expect(informeCon(actividad).sinActividad).toBe(false);
  });

  it('no cambia si después cambian las listas con las que se creó', () => {
    const estaciones = ['estacion-norte'];
    const informe = informeCon({
      ...ACTIVIDAD_VACIA,
      estacionesInscritas: estaciones,
    });

    estaciones.push('estacion-sur');

    expect(informe.estacionesInscritas).toEqual(['estacion-norte']);
  });

  describe('detalleEstacionesInscritas', () => {
    function conEstaciones(
      inscritas: string[],
      estaciones: readonly Estacion[] | null | undefined,
    ): InformeTransportista {
      return InformeTransportista.crear({
        transportista: TRANSPORTISTA,
        actividad: { ...ACTIVIDAD_VACIA, estacionesInscritas: inscritas },
        generadoEn: FECHA_INFORME,
        estaciones,
      });
    }

    it('da los datos de cada inscrita en el orden de las inscripciones', () => {
      const informe = conEstaciones([MAYOR.id, CAMPUS.id], [CAMPUS, MAYOR]);

      expect(informe.conDatosDeEstaciones).toBe(true);
      expect(informe.detalleEstacionesInscritas.map(({ id }) => id)).toEqual([
        MAYOR.id,
        CAMPUS.id,
      ]);
      expect(informe.detalleEstacionesInscritas[0].datos).toEqual({
        nombre: MAYOR.nombre,
        codigoPostal: MAYOR.codigoPostal,
        capacidad: MAYOR.capacidad,
        tieneHuecosLibres: MAYOR.tieneHuecosLibres,
      });
    });

    it('una inscrita que CicloHub no devuelve queda sin datos', () => {
      const informe = conEstaciones(['estacion-dada-de-baja'], [CAMPUS]);

      expect(informe.detalleEstacionesInscritas).toEqual([
        { id: 'estacion-dada-de-baja', datos: null },
      ]);
    });

    it.each([
      ['null', null],
      ['sin indicar', undefined],
    ])('con las estaciones a %s no hay datos de CicloHub', (_caso, valor) => {
      const informe = conEstaciones([CAMPUS.id], valor);

      expect(informe.conDatosDeEstaciones).toBe(false);
      expect(informe.detalleEstacionesInscritas).toEqual([
        { id: CAMPUS.id, datos: null },
      ]);
    });

    it('no cambia si después cambia la lista de estaciones con la que se creó', () => {
      const estaciones: Estacion[] = [CAMPUS];
      const informe = conEstaciones([MAYOR.id], estaciones);

      estaciones.push(MAYOR);

      expect(informe.detalleEstacionesInscritas[0].datos).toBeNull();
    });
  });

  describe('trasladosPorMes', () => {
    it('cuenta los traslados de cada mes y rellena con 0 los meses sin traslados', () => {
      expect(informeCon(ACTIVIDAD_CON_DATOS).trasladosPorMes).toEqual([
        { mes: '2026-10', total: 1 },
        { mes: '2026-11', total: 0 },
        { mes: '2026-12', total: 2 },
      ]);
    });

    it('con un solo mes devuelve solo ese mes', () => {
      const informe = informeCon({
        ...ACTIVIDAD_VACIA,
        traslados: [traslado('2026-12-01T10:00:00Z')],
      });

      expect(informe.trasladosPorMes).toEqual([{ mes: '2026-12', total: 1 }]);
    });

    it('ordena los meses aunque los traslados lleguen desordenados', () => {
      const informe = informeCon({
        ...ACTIVIDAD_VACIA,
        traslados: [
          traslado('2026-12-01T10:00:00Z'),
          traslado('2026-11-01T10:00:00Z'),
        ],
      });

      expect(informe.trasladosPorMes.map((m) => m.mes)).toEqual([
        '2026-11',
        '2026-12',
      ]);
    });

    it('pasa de diciembre a enero del año siguiente', () => {
      const informe = informeCon({
        ...ACTIVIDAD_VACIA,
        traslados: [
          traslado('2026-11-15T10:00:00Z'),
          traslado('2027-02-15T10:00:00Z'),
        ],
      });

      expect(informe.trasladosPorMes.map((m) => m.mes)).toEqual([
        '2026-11',
        '2026-12',
        '2027-01',
        '2027-02',
      ]);
    });

    it('cuenta el mes en hora de Madrid, no en UTC (valor límite)', () => {
      // 23:30 UTC del 31 de octubre son las 00:30 del 1 de noviembre en Madrid.
      const informe = informeCon({
        ...ACTIVIDAD_VACIA,
        traslados: [
          traslado('2026-10-31T22:59:59Z'),
          traslado('2026-10-31T23:30:00Z'),
        ],
      });

      expect(informe.trasladosPorMes).toEqual([
        { mes: '2026-10', total: 1 },
        { mes: '2026-11', total: 1 },
      ]);
    });
  });
});
