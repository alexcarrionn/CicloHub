import { EVENTOS_INTEGRACION, TOPICS } from '@app/contratos';
import { Logger } from '@nestjs/common';
import {
  ConsumerRunConfig,
  EachMessagePayload,
  IHeaders,
  Kafka,
  KafkaMessage,
} from 'kafkajs';
import { INTENTOS_MAXIMOS } from './configuracion';
import { CABECERA_ERROR, KafkaEventBus } from './kafka-event-bus';

const {
  BICICLETA_ALQUILADA,
  BICICLETA_DADA_DE_ALTA,
  BICICLETA_DEVUELTA,
  GESTOR_AUTORIZADO,
} = EVENTOS_INTEGRACION;

/** Dobles del productor, el consumidor y el cliente de kafkajs. */
function crearKafkaFalso() {
  const productor = {
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn().mockResolvedValue(undefined),
    send: jest.fn().mockResolvedValue([]),
  };
  let configuracionRun: ConsumerRunConfig | undefined;
  const consumidor = {
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn().mockResolvedValue(undefined),
    subscribe: jest.fn().mockResolvedValue(undefined),
    commitOffsets: jest.fn().mockResolvedValue(undefined),
    run: jest.fn((config: ConsumerRunConfig) => {
      configuracionRun = config;
      return Promise.resolve();
    }),
  };
  const kafka = {
    producer: jest.fn(() => productor),
    consumer: jest.fn(() => consumidor),
  };
  /** Simula que llega un mensaje al consumidor. */
  const recibir = (payload: EachMessagePayload) => {
    if (!configuracionRun?.eachMessage) {
      throw new Error('El consumidor no se ha puesto en marcha');
    }
    return configuracionRun.eachMessage(payload);
  };
  return { kafka, productor, consumidor, recibir };
}

function mensaje({
  tipo,
  valor,
  offset = '41',
}: {
  tipo?: string;
  valor: string;
  offset?: string;
}): EachMessagePayload {
  const headers: IHeaders = tipo ? { tipo: Buffer.from(tipo) } : {};
  const message: KafkaMessage = {
    key: Buffer.from('bici-1'),
    value: Buffer.from(valor),
    headers,
    offset,
    timestamp: '0',
    attributes: 0,
  };
  return {
    topic: TOPICS.PRESTAMOS,
    partition: 2,
    message,
    heartbeat: jest.fn(),
    pause: jest.fn(),
  };
}

describe('KafkaEventBus', () => {
  let falso: ReturnType<typeof crearKafkaFalso>;
  let bus: KafkaEventBus;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    falso = crearKafkaFalso();
    bus = new KafkaEventBus(falso.kafka as unknown as Kafka);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('productor', () => {
    it('es idempotente y no crea topics por su cuenta', () => {
      expect(falso.kafka.producer).toHaveBeenCalledWith(
        expect.objectContaining({
          idempotent: true,
          allowAutoTopicCreation: false,
        }),
      );
    });

    it('se conecta al iniciar el módulo', async () => {
      await bus.onModuleInit();

      expect(falso.productor.connect).toHaveBeenCalledTimes(1);
    });

    it('reutiliza la conexión establecida para publicaciones posteriores', async () => {
      await bus.publish(BICICLETA_ALQUILADA, {}, 'b-1');
      await bus.publish(BICICLETA_ALQUILADA, {}, 'b-2');

      expect(falso.productor.connect).toHaveBeenCalledTimes(1);
      expect(falso.productor.send).toHaveBeenCalledTimes(2);
    });

    it('puede aplazar la conexión y reintentarla al publicar', async () => {
      const publicadorDiferido = new KafkaEventBus(
        falso.kafka as unknown as Kafka,
        false,
      );
      falso.productor.connect
        .mockRejectedValueOnce(new Error('broker no disponible'))
        .mockResolvedValueOnce(undefined);

      await publicadorDiferido.onModuleInit();
      expect(falso.productor.connect).not.toHaveBeenCalled();

      await expect(
        publicadorDiferido.publish(BICICLETA_ALQUILADA, {}, 'b-1'),
      ).rejects.toThrow('broker no disponible');
      expect(falso.productor.send).not.toHaveBeenCalled();

      await publicadorDiferido.publish(BICICLETA_ALQUILADA, {}, 'b-1');

      expect(falso.productor.connect).toHaveBeenCalledTimes(2);
      expect(falso.productor.send).toHaveBeenCalledTimes(1);
      await publicadorDiferido.onModuleDestroy();
    });

    it('comparte una conexión diferida entre publicaciones concurrentes', async () => {
      const publicadorDiferido = new KafkaEventBus(
        falso.kafka as unknown as Kafka,
        false,
      );
      let conectar!: () => void;
      falso.productor.connect.mockImplementation(
        () =>
          new Promise<void>((resolve) => {
            conectar = resolve;
          }),
      );
      await publicadorDiferido.onModuleInit();

      const primeraPublicacion = publicadorDiferido.publish(
        BICICLETA_ALQUILADA,
        {},
        'b-1',
      );
      const segundaPublicacion = publicadorDiferido.publish(
        BICICLETA_ALQUILADA,
        {},
        'b-2',
      );

      expect(falso.productor.connect).toHaveBeenCalledTimes(1);
      expect(falso.productor.send).not.toHaveBeenCalled();

      conectar();
      await Promise.all([primeraPublicacion, segundaPublicacion]);

      expect(falso.productor.send).toHaveBeenCalledTimes(2);
      await publicadorDiferido.onModuleDestroy();
    });
  });

  describe('publish', () => {
    it('publica en el topic del servicio que emite el evento, con su clave y su tipo', async () => {
      await bus.publish(BICICLETA_ALQUILADA, { bicicletaId: 'b-1' }, 'b-1');

      expect(falso.productor.send).toHaveBeenCalledWith({
        topic: 'prestamos.eventos',
        acks: -1,
        messages: [
          {
            key: 'b-1',
            value: '{"bicicletaId":"b-1"}',
            headers: { tipo: 'BicicletaAlquilada' },
          },
        ],
      });
    });

    it('publica los eventos de E3-140 en el topic de estaciones-bici', async () => {
      const sobre = {
        idEvento: 'df650bea-116b-4c0d-9e45-e3064894a418',
        tipo: BICICLETA_DADA_DE_ALTA,
        ocurridoEn: '2026-12-20T12:00:00.000Z',
        version: 1,
        datos: { bicicletaId: 'bici-1', gestorId: 'gestor-1' },
      };

      await bus.publish(BICICLETA_DADA_DE_ALTA, sobre, 'bici-1');

      expect(falso.productor.send).toHaveBeenCalledWith({
        topic: TOPICS.ESTACIONES_BICI,
        acks: -1,
        messages: [
          {
            key: 'bici-1',
            value: JSON.stringify(sobre),
            headers: { tipo: BICICLETA_DADA_DE_ALTA },
          },
        ],
      });
    });

    it('rechaza un evento que no está en los contratos', async () => {
      await expect(bus.publish('EventoInventado', {}, 'x')).rejects.toThrow(
        'EventoInventado',
      );

      expect(falso.productor.send).not.toHaveBeenCalled();
    });

    it('falla si el broker no confirma la publicación', async () => {
      falso.productor.send.mockRejectedValue(new Error('broker caído'));

      await expect(bus.publish(BICICLETA_ALQUILADA, {}, 'b-1')).rejects.toThrow(
        'broker caído',
      );
    });
  });

  describe('subscribe', () => {
    it('crea un consumidor por servicio y lo suscribe a cada topic una sola vez', async () => {
      await bus.subscribe(BICICLETA_ALQUILADA, jest.fn(), 'estaciones-bici');
      await bus.subscribe(BICICLETA_DEVUELTA, jest.fn(), 'estaciones-bici');

      await bus.onApplicationBootstrap();

      expect(falso.kafka.consumer).toHaveBeenCalledTimes(1);
      expect(falso.kafka.consumer).toHaveBeenCalledWith({
        groupId: 'estaciones-bici',
      });
      expect(falso.consumidor.subscribe).toHaveBeenCalledWith({
        topics: ['prestamos.eventos'],
        fromBeginning: true,
      });
      expect(falso.consumidor.run).toHaveBeenCalledWith(
        expect.objectContaining({ autoCommit: false }),
      );
    });

    it('rechaza un evento que no está en los contratos', async () => {
      await expect(
        bus.subscribe('EventoInventado', jest.fn(), 'prestamos'),
      ).rejects.toThrow('EventoInventado');
    });

    it('rechaza suscripciones cuando el consumidor ya está leyendo', async () => {
      await bus.onApplicationBootstrap();

      await expect(
        bus.subscribe(GESTOR_AUTORIZADO, jest.fn(), 'prestamos'),
      ).rejects.toThrow('onModuleInit');
    });
  });

  describe('al recibir un mensaje', () => {
    let manejador: jest.Mock;

    beforeEach(async () => {
      manejador = jest.fn().mockResolvedValue(undefined);
      await bus.subscribe(BICICLETA_ALQUILADA, manejador, 'estaciones-bici');
      await bus.onApplicationBootstrap();
    });

    it('entrega el payload al manejador y confirma el offset siguiente', async () => {
      await falso.recibir(
        mensaje({ tipo: BICICLETA_ALQUILADA, valor: '{"bicicletaId":"b-1"}' }),
      );

      expect(manejador).toHaveBeenCalledWith({ bicicletaId: 'b-1' });
      expect(falso.consumidor.commitOffsets).toHaveBeenCalledWith([
        { topic: 'prestamos.eventos', partition: 2, offset: '42' },
      ]);
    });

    it('salta los eventos del topic que no le interesan, pero confirma su offset', async () => {
      await falso.recibir(mensaje({ tipo: BICICLETA_DEVUELTA, valor: '{}' }));

      expect(manejador).not.toHaveBeenCalled();
      expect(falso.consumidor.commitOffsets).toHaveBeenCalledTimes(1);
    });

    it('salta los mensajes sin cabecera de tipo', async () => {
      await falso.recibir(mensaje({ valor: '{}' }));

      expect(manejador).not.toHaveBeenCalled();
      expect(falso.consumidor.commitOffsets).toHaveBeenCalledTimes(1);
    });

    it('reintenta si el manejador falla y no usa la DLQ si al final va bien', async () => {
      manejador
        .mockRejectedValueOnce(new Error('fallo puntual'))
        .mockResolvedValueOnce(undefined);

      await falso.recibir(mensaje({ tipo: BICICLETA_ALQUILADA, valor: '{}' }));

      expect(manejador).toHaveBeenCalledTimes(2);
      expect(falso.productor.send).not.toHaveBeenCalled();
      expect(falso.consumidor.commitOffsets).toHaveBeenCalledTimes(1);
    });

    it('manda el mensaje a la DLQ tras agotar los intentos y confirma su offset', async () => {
      manejador.mockRejectedValue(new Error('siempre falla'));

      await falso.recibir(mensaje({ tipo: BICICLETA_ALQUILADA, valor: '{}' }));

      expect(manejador).toHaveBeenCalledTimes(INTENTOS_MAXIMOS);
      expect(falso.productor.send).toHaveBeenCalledWith({
        topic: 'prestamos.eventos.dlq',
        acks: -1,
        messages: [
          expect.objectContaining({
            headers: expect.objectContaining({
              [CABECERA_ERROR]: 'siempre falla',
            }) as IHeaders,
          }),
        ],
      });
      expect(falso.consumidor.commitOffsets).toHaveBeenCalledTimes(1);
    });

    it('manda a la DLQ sin reintentar un mensaje que no es JSON', async () => {
      await falso.recibir(
        mensaje({ tipo: BICICLETA_ALQUILADA, valor: 'no es json' }),
      );

      expect(manejador).not.toHaveBeenCalled();
      expect(falso.productor.send).toHaveBeenCalledWith(
        expect.objectContaining({ topic: 'prestamos.eventos.dlq' }),
      );
    });

    it('no confirma el offset si no puede mandar el mensaje a la DLQ', async () => {
      manejador.mockRejectedValue(new Error('siempre falla'));
      falso.productor.send.mockRejectedValue(new Error('broker caído'));

      await expect(
        falso.recibir(mensaje({ tipo: BICICLETA_ALQUILADA, valor: '{}' })),
      ).rejects.toThrow('broker caído');

      expect(falso.consumidor.commitOffsets).not.toHaveBeenCalled();
    });

    it('lee el tipo aunque la cabecera llegue como lista', async () => {
      const recibido = mensaje({ valor: '{}' });
      recibido.message.headers = { tipo: [Buffer.from(BICICLETA_ALQUILADA)] };

      await falso.recibir(recibido);

      expect(manejador).toHaveBeenCalledWith({});
    });

    it('guarda en la DLQ el motivo aunque el fallo no sea un Error', async () => {
      manejador.mockRejectedValue('timeout');

      await falso.recibir(mensaje({ tipo: BICICLETA_ALQUILADA, valor: '{}' }));

      expect(falso.productor.send).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [
            expect.objectContaining({
              headers: expect.objectContaining({
                [CABECERA_ERROR]: 'timeout',
              }) as IHeaders,
            }),
          ],
        }),
      );
    });

    it('manda a la DLQ un mensaje sin contenido', async () => {
      const recibido = mensaje({ tipo: BICICLETA_ALQUILADA, valor: '' });
      recibido.message.value = null;

      await falso.recibir(recibido);

      expect(manejador).not.toHaveBeenCalled();
      expect(falso.productor.send).toHaveBeenCalledWith(
        expect.objectContaining({ topic: 'prestamos.eventos.dlq' }),
      );
    });
  });

  it('desconecta el consumidor y el productor al cerrar', async () => {
    await bus.onModuleInit();
    await bus.subscribe(GESTOR_AUTORIZADO, jest.fn(), 'prestamos');
    await bus.onApplicationBootstrap();

    await bus.onModuleDestroy();

    expect(falso.consumidor.disconnect).toHaveBeenCalledTimes(1);
    expect(falso.productor.disconnect).toHaveBeenCalledTimes(1);
  });
});
