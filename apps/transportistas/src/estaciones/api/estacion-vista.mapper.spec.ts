import { TEXTOS } from '../../idioma';
import {
  CAMION,
  CatalogoEnMemoria,
  MAYOR,
} from '../../../test/datos/estaciones';
import { ListadoEstaciones } from '../dominio/listado-estaciones';
import { EstacionVistaMapper } from './estacion-vista.mapper';

describe('EstacionVistaMapper', () => {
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

  it('traduce estados de anclajes en el detalle al idioma elegido', () => {
    const catalogo = new CatalogoEnMemoria();
    catalogo.anclajes.set(MAYOR.id, {
      estacionId: MAYOR.id,
      capacidad: 2,
      capacidadUtil: 1,
      anclajes: [
        { numero: 1, estado: 'OPERATIVO', bicicletaId: null },
        { numero: 2, estado: 'AVERIADO', bicicletaId: null },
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
    expect(
      traducido.anclajes.anclajes.map(({ estadoTexto }) => estadoTexto),
    ).toEqual(['Operativo', 'Averiado']);
  });
});
