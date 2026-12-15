import { BROKER_LOCAL, brokersKafka } from './configuracion';

describe('brokersKafka', () => {
  it('lee la lista de brokers separada por comas', () => {
    const brokers = brokersKafka({
      KAFKA_BROKERS: 'kafka-1:9092,kafka-2:9092',
    });

    expect(brokers).toEqual(['kafka-1:9092', 'kafka-2:9092']);
  });

  it('quita los espacios y las entradas vacías', () => {
    const brokers = brokersKafka({ KAFKA_BROKERS: ' kafka-1:9092 , ,' });

    expect(brokers).toEqual(['kafka-1:9092']);
  });

  it('usa el broker local si no hay variable', () => {
    const brokers = brokersKafka({});

    expect(brokers).toEqual([BROKER_LOCAL]);
  });

  it('usa el broker local si la variable está vacía', () => {
    const brokers = brokersKafka({ KAFKA_BROKERS: '' });

    expect(brokers).toEqual([BROKER_LOCAL]);
  });
});
