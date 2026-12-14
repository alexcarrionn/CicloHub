import { SERVICIOS } from '../servicios';
import { TOPICS, topicDlq, topicServicio } from './topics';

describe('topics', () => {
  it('forma el topic de un servicio con su nombre y .eventos', () => {
    const topic = topicServicio(SERVICIOS.ESTACIONES_BICI);

    expect(topic).toBe('estaciones-bici.eventos');
  });

  it('tiene un topic distinto para cada servicio', () => {
    const topics = Object.values(TOPICS);

    expect(topics).toHaveLength(Object.values(SERVICIOS).length);
    expect(new Set(topics).size).toBe(topics.length);
  });

  it('forma el topic de mensajes fallidos añadiendo .dlq', () => {
    const dlq = topicDlq(TOPICS.PRESTAMOS);

    expect(dlq).toBe('prestamos.eventos.dlq');
  });
});
