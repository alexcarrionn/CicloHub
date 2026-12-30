import { TEXTOS } from '../../idioma';
import {
  CAMION,
  CatalogoEnMemoria,
  MAYOR,
} from '../../../test/datos/estaciones';
import { ListadoEstaciones } from '../dominio/listado-estaciones';
import { EstacionVistaMapper } from './estacion-vista.mapper';

describe('EstacionVistaMapper', () => {
  it('solo permite recoger bicis disponibles en anclajes operativos', () => {
    const traducido = EstacionVistaMapper.detalle(
      {
        estacion: MAYOR,
        anclajes: {
          estacionId: MAYOR.id,
          capacidad: 3,
          capacidadUtil: 2,
          anclajes: [
            {
              numero: 1,
              estado: 'OPERATIVO',
              bicicletaId: 'bici-disponible',
              bicicletaEstado: 'DISPONIBLE',
            },
            {
              numero: 2,
              estado: 'AVERIADO',
              bicicletaId: 'bici-en-anclaje-averiado',
              bicicletaEstado: 'DISPONIBLE',
            },
            {
              numero: 3,
              estado: 'OPERATIVO',
              bicicletaId: 'bici-alquilada',
              bicicletaEstado: 'ALQUILADA',
            },
          ],
        },
        bicisEnTransito: [
          {
            bicicletaId: 'bici-transito-1',
            estacionOrigenId: MAYOR.id,
            recogidaEn: new Date('2026-12-20T09:00:00.000Z'),
            estacionOrigenNombre: MAYOR.nombre,
          },
        ],
      },
      TEXTOS.es,
    );

    expect(
      traducido.anclajes.anclajes.map(({ puedeRecoger }) => puedeRecoger),
    ).toEqual([true, false, false]);
    expect(traducido.bicisEnTransito[0]).toMatchObject({
      estacionOrigenTexto: MAYOR.nombre,
      puedeDejar: false,
    });
  });

  it('traduce el estado de estaciones y conserva indicadores de disponibilidad', () => {
    const listado = ListadoEstaciones.crear([MAYOR, CAMION], [MAYOR.id]);

    const traducido = EstacionVistaMapper.listado(listado, TEXTOS.en);

    expect(traducido.inscritas[0]).toMatchObject({
      id: MAYOR.id,
      estadoTexto: 'Active',
      tieneHuecosLibres: false,
      tieneBicisDisponibles: true,
    });
    expect(traducido.otras[0].estadoTexto).toBe('Active');
  });

  it('muestra la estación dada de baja con su texto y clase de error', () => {
    const estacionDadaDeBaja = { ...MAYOR, estado: 'BAJA' as const };
    const listado = ListadoEstaciones.crear([estacionDadaDeBaja], []);

    const traducido = EstacionVistaMapper.listado(listado, TEXTOS.es);

    expect(traducido.otras[0]).toMatchObject({
      estadoTexto: 'Fuera de servicio',
      estadoBadgeClase: 'badge-error',
    });
  });

  it('traduce estados de anclajes en el detalle al idioma elegido', () => {
    const catalogo = new CatalogoEnMemoria();
    catalogo.anclajes.set(MAYOR.id, {
      estacionId: MAYOR.id,
      capacidad: 2,
      capacidadUtil: 1,
      anclajes: [
        {
          numero: 1,
          estado: 'OPERATIVO',
          bicicletaId: 'bici-1',
          bicicletaEstado: 'DISPONIBLE',
        },
        {
          numero: 2,
          estado: 'AVERIADO',
          bicicletaId: null,
          bicicletaEstado: null,
        },
        {
          numero: 3,
          estado: 'OPERATIVO',
          bicicletaId: 'bici-3',
          bicicletaEstado: 'ALQUILADA',
        },
        {
          numero: 4,
          estado: 'OPERATIVO',
          bicicletaId: 'bici-4',
          bicicletaEstado: 'EN_TRANSITO',
        },
        {
          numero: 5,
          estado: 'OPERATIVO',
          bicicletaId: 'bici-5',
          bicicletaEstado: 'NO_DISPONIBLE',
        },
        {
          numero: 6,
          estado: 'OPERATIVO',
          bicicletaId: 'bici-6',
          bicicletaEstado: 'BAJA',
        },
      ],
    });
    const anclajes = catalogo.anclajes.get(MAYOR.id);
    if (anclajes === undefined) throw new Error('Faltan anclajes de prueba');

    const traducido = EstacionVistaMapper.detalle(
      {
        estacion: MAYOR,
        anclajes,
        bicisEnTransito: [],
      },
      TEXTOS.es,
    );

    expect(traducido.estacion.estadoTexto).toBe('Activa');
    expect(traducido.estacion.estadoBadgeClase).toBe('badge-success');
    expect(
      traducido.anclajes.anclajes.map(({ estadoTexto }) => estadoTexto),
    ).toEqual([
      'Operativo',
      'Averiado',
      'Operativo',
      'Operativo',
      'Operativo',
      'Operativo',
    ]);
    expect(
      traducido.anclajes.anclajes.map(
        ({ estadoBadgeClase }) => estadoBadgeClase,
      ),
    ).toEqual([
      'badge-success',
      'badge-error',
      'badge-success',
      'badge-success',
      'badge-success',
      'badge-success',
    ]);
    expect(
      traducido.anclajes.anclajes.map(
        ({ bicicletaEstadoTexto }) => bicicletaEstadoTexto,
      ),
    ).toEqual([
      'Disponible',
      null,
      'Alquilada',
      'En tránsito',
      'No disponible',
      'Dada de baja',
    ]);
    expect(
      traducido.anclajes.anclajes.map(
        ({ bicicletaEstadoStatusClase, bicicletaIconoClase }) => [
          bicicletaEstadoStatusClase,
          bicicletaIconoClase,
        ],
      ),
    ).toEqual([
      ['status-success', 'text-success'],
      ['status-neutral', 'text-neutral'],
      ['status-neutral', 'text-neutral'],
      ['status-info', 'text-info'],
      ['status-warning', 'text-warning'],
      ['status-error', 'text-error'],
    ]);

    const ingles = EstacionVistaMapper.detalle(
      {
        estacion: MAYOR,
        anclajes,
        bicisEnTransito: [],
      },
      TEXTOS.en,
    );
    expect(
      ingles.anclajes.anclajes.map(
        ({ bicicletaEstadoTexto }) => bicicletaEstadoTexto,
      ),
    ).toEqual([
      'Available',
      null,
      'Rented',
      'In transit',
      'Unavailable',
      'Retired',
    ]);
  });
});
