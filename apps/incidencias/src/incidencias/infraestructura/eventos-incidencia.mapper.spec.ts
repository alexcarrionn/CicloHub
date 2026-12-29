import { IncidenciaCreadaEvent } from '../dominio/eventos/incidencia-creada.event';
import { TipoIncidencia } from '../dominio/tipo-incidencia';
import {
  EventosIncidenciaMapper,
  streamDeIncidencia,
} from './eventos-incidencia.mapper';

const CREADA = new IncidenciaCreadaEvent(
  'incidencia-1',
  TipoIncidencia.ESTACION_LLENA,
  'gestor-1',
  'bici-1',
  'estacion-1',
  'usuario-1',
  'Freno roto',
  new Date('2026-12-21T10:00:00.000Z'),
);

describe('EventosIncidenciaMapper', () => {
  it('guarda IncidenciaCreada como JSON con el gestor y la fecha en ISO', () => {
    const guardado = EventosIncidenciaMapper.aPersistencia(CREADA);

    expect(guardado.type).toBe('IncidenciaCreada');
    expect(guardado.contentType).toBe('application/json');
    expect(guardado.data).toEqual({
      incidenciaId: 'incidencia-1',
      tipo: 'ESTACION_LLENA',
      gestorId: 'gestor-1',
      bicicletaId: 'bici-1',
      estacionId: 'estacion-1',
      usuarioId: 'usuario-1',
      descripcion: 'Freno roto',
      creadaEn: '2026-12-21T10:00:00.000Z',
    });
  });

  it('ida y vuelta: leer lo guardado da el mismo evento', () => {
    const { type, data } = EventosIncidenciaMapper.aPersistencia(CREADA);

    expect(EventosIncidenciaMapper.aDominio(type, data)).toEqual(CREADA);
  });

  it('lee como AVERIA un IncidenciaCreada antiguo, guardado sin tipo (E3-18)', () => {
    const antiguo = {
      incidenciaId: 'incidencia-1',
      gestorId: 'gestor-1',
      bicicletaId: 'bici-1',
      estacionId: 'estacion-1',
      usuarioId: 'usuario-1',
      descripcion: 'Freno roto',
      creadaEn: '2026-12-21T10:00:00.000Z',
    };

    const evento = EventosIncidenciaMapper.aDominio(
      'IncidenciaCreada',
      antiguo,
    );

    expect(evento.tipo).toBe(TipoIncidencia.AVERIA);
  });

  it('lanza un error con un tipo de evento desconocido', () => {
    expect(() =>
      EventosIncidenciaMapper.aDominio('IncidenciaBorrada', {}),
    ).toThrow('Tipo de evento de incidencia desconocido: IncidenciaBorrada');
  });

  it('el stream de una incidencia es incidencia-{id}', () => {
    expect(streamDeIncidencia('abc')).toBe('incidencia-abc');
  });
});
