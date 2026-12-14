import { crearEventoIntegracion } from './evento-integracion';
import { EVENTOS_INTEGRACION } from './eventos-integracion';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('crearEventoIntegracion', () => {
  it('envuelve los datos con su tipo, un id, la fecha y la versión', () => {
    const ocurridoEn = new Date('2026-12-14T10:00:00Z');

    const evento = crearEventoIntegracion({
      tipo: EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
      datos: { bicicletaId: 'b-1' },
      ocurridoEn,
      version: 2,
    });

    expect(evento).toEqual({
      idEvento: expect.stringMatching(UUID_V4) as string,
      tipo: 'BicicletaAlquilada',
      ocurridoEn: '2026-12-14T10:00:00.000Z',
      version: 2,
      datos: { bicicletaId: 'b-1' },
    });
  });

  it('usa la versión 1 y el instante actual si no se indican', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-14T10:00:00Z'));

    const evento = crearEventoIntegracion({
      tipo: EVENTOS_INTEGRACION.ESTACION_LLENA,
      datos: {},
    });

    expect(evento.version).toBe(1);
    expect(evento.ocurridoEn).toBe('2026-12-14T10:00:00.000Z');
    jest.useRealTimers();
  });

  it('da un id distinto a cada evento', () => {
    const primero = crearEventoIntegracion({
      tipo: EVENTOS_INTEGRACION.ESTACION_LLENA,
      datos: {},
    });
    const segundo = crearEventoIntegracion({
      tipo: EVENTOS_INTEGRACION.ESTACION_LLENA,
      datos: {},
    });

    expect(primero.idEvento).not.toBe(segundo.idEvento);
  });

  it('se puede enviar como JSON y recuperar igual', () => {
    const evento = crearEventoIntegracion({
      tipo: EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
      datos: { gestorId: 'g-1' },
    });

    const recibido: unknown = JSON.parse(JSON.stringify(evento));

    expect(recibido).toEqual(evento);
  });
});
