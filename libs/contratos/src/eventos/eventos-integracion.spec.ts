import { EVENTOS_INTEGRACION, TOPIC_DE_EVENTO } from './eventos-integracion';
import { TOPICS } from './topics';

describe('eventos de integración', () => {
  it('no repite ningún nombre de evento', () => {
    const nombres = Object.values(EVENTOS_INTEGRACION);

    expect(new Set(nombres).size).toBe(nombres.length);
  });

  it('asigna un topic a cada evento', () => {
    const conTopic = Object.keys(TOPIC_DE_EVENTO).sort();

    expect(conTopic).toEqual(Object.values(EVENTOS_INTEGRACION).sort());
  });

  it.each([
    [EVENTOS_INTEGRACION.GESTOR_AUTORIZADO, TOPICS.USUARIOS],
    [EVENTOS_INTEGRACION.ESTACION_LLENA, TOPICS.ESTACIONES_BICI],
    [EVENTOS_INTEGRACION.BICICLETA_ALQUILADA, TOPICS.PRESTAMOS],
    [EVENTOS_INTEGRACION.LIBERAR_ANCLAJE, TOPICS.PRESTAMOS],
  ])(
    'publica %s en el topic del servicio que lo emite (%s)',
    (evento, topic) => {
      expect(TOPIC_DE_EVENTO[evento]).toBe(topic);
    },
  );
});
