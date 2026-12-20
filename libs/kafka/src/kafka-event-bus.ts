import {
  CABECERA_TIPO_EVENTO,
  NombreEventoIntegracion,
  NombreTopic,
  TOPIC_DE_EVENTO,
  topicDlq,
} from '@app/contratos';
import { EventBusPort, ManejadorEventoIntegracion } from '@app/shared';
import {
  Inject,
  Injectable,
  Logger,
  Optional,
  OnApplicationBootstrap,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  Consumer,
  EachMessagePayload,
  IHeaders,
  Kafka,
  KafkaMessage,
  Partitioners,
  Producer,
} from 'kafkajs';
import {
  INTENTOS_MAXIMOS,
  KAFKA_CLIENTE,
  KAFKA_CONECTAR_PRODUCTOR_AL_INICIO,
} from './configuracion';

/** Cabecera que lleva el motivo del fallo en un mensaje de la DLQ. */
export const CABECERA_ERROR = 'error';

interface Suscripcion {
  manejador: ManejadorEventoIntegracion;
  topic: NombreTopic;
}

/** Lo necesario para entregar un mensaje a su manejador. */
interface Entrega {
  tipo: string;
  manejador: ManejadorEventoIntegracion;
  payload: unknown;
  offset: string;
}

/** Suscripciones de un grupo de consumidores, por nombre de evento. */
type SuscripcionesGrupo = Map<string, Suscripcion>;

function esEventoIntegracion(
  nombre: string,
): nombre is NombreEventoIntegracion {
  return Object.hasOwn(TOPIC_DE_EVENTO, nombre);
}

function leerCabecera(cabeceras: IHeaders | undefined, nombre: string) {
  const valor = cabeceras?.[nombre];
  const primero = Array.isArray(valor) ? valor[0] : valor;
  return primero?.toString();
}

/** El offset que se confirma es el del siguiente mensaje que hay que leer. */
function siguienteOffset(offset: string): string {
  return (BigInt(offset) + BigInt(1)).toString();
}

function describirError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Adaptador de `EventBusPort` sobre Kafka con kafkajs.
 *
 * Publicar:
 * - cada evento va al topic del servicio que lo emite (`TOPIC_DE_EVENTO`),
 *   con el tipo en la cabecera `tipo` y como clave el id del agregado, para
 *   que los eventos de un mismo agregado lleguen en orden;
 * - el productor es idempotente y espera la confirmación de todas las
 *   réplicas (`acks: -1`).
 *
 * Consumir:
 * - un grupo de consumidores por servicio (`consumerName`): las réplicas del
 *   servicio se reparten las particiones y cada servicio lee con su offset;
 * - las suscripciones se registran durante el arranque (`onModuleInit` de los
 *   módulos) y el consumidor empieza a leer en `onApplicationBootstrap`,
 *   porque kafkajs no admite nuevas suscripciones con el consumidor en marcha;
 * - el offset se confirma después de procesar (*at-least-once*). Si el
 *   manejador falla `INTENTOS_MAXIMOS` veces, el mensaje va a `<topic>.dlq`
 *   y se confirma, para no bloquear la partición.
 */
@Injectable()
export class KafkaEventBus
  extends EventBusPort
  implements OnModuleInit, OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(KafkaEventBus.name);

  private readonly productor: Producer;

  private productorConectado = false;

  private conexionProductor: Promise<void> | undefined;

  private readonly grupos = new Map<string, SuscripcionesGrupo>();

  private readonly consumidores: Consumer[] = [];

  private consumiendo = false;

  constructor(
    @Inject(KAFKA_CLIENTE) private readonly kafka: Kafka,
    @Optional()
    @Inject(KAFKA_CONECTAR_PRODUCTOR_AL_INICIO)
    private readonly conectarProductorAlInicio = true,
  ) {
    super();
    this.productor = kafka.producer({
      idempotent: true,
      // Los topics los crea el script de despliegue con sus particiones y
      // réplicas; un nombre mal escrito no debe crear uno nuevo.
      allowAutoTopicCreation: false,
      createPartitioner: Partitioners.DefaultPartitioner,
    });
  }

  async onModuleInit(): Promise<void> {
    if (this.conectarProductorAlInicio) {
      await this.conectarProductor();
    }
  }

  async onApplicationBootstrap(): Promise<void> {
    await Promise.all(
      [...this.grupos].map(([grupo, suscripciones]) =>
        this.arrancarConsumidor(grupo, suscripciones),
      ),
    );
    this.consumiendo = true;
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(this.consumidores.map((c) => c.disconnect()));
    await this.conexionProductor?.catch(() => undefined);
    if (this.productorConectado) {
      await this.productor.disconnect();
      this.productorConectado = false;
    }
  }

  async publish(
    eventName: string,
    payload: unknown,
    key: string,
  ): Promise<void> {
    if (!esEventoIntegracion(eventName)) {
      throw new Error(`Evento de integración desconocido: ${eventName}`);
    }
    await this.conectarProductor();
    await this.productor.send({
      topic: TOPIC_DE_EVENTO[eventName],
      acks: -1,
      messages: [
        {
          key,
          value: JSON.stringify(payload),
          headers: { [CABECERA_TIPO_EVENTO]: eventName },
        },
      ],
    });
  }

  private async conectarProductor(): Promise<void> {
    if (this.productorConectado) {
      return;
    }
    if (this.conexionProductor === undefined) {
      this.conexionProductor = this.productor
        .connect()
        .then(() => {
          this.productorConectado = true;
        })
        .finally(() => {
          this.conexionProductor = undefined;
        });
    }
    await this.conexionProductor;
  }

  subscribe(
    eventName: string,
    handler: ManejadorEventoIntegracion,
    consumerName: string,
  ): Promise<void> {
    if (!esEventoIntegracion(eventName)) {
      return Promise.reject(
        new Error(`Evento de integración desconocido: ${eventName}`),
      );
    }
    if (this.consumiendo) {
      return Promise.reject(
        new Error(
          `Suscripción a ${eventName} tras el arranque: suscríbete en onModuleInit`,
        ),
      );
    }
    const suscripciones =
      this.grupos.get(consumerName) ?? new Map<string, Suscripcion>();
    suscripciones.set(eventName, {
      manejador: handler,
      topic: TOPIC_DE_EVENTO[eventName],
    });
    this.grupos.set(consumerName, suscripciones);
    return Promise.resolve();
  }

  private async arrancarConsumidor(
    grupo: string,
    suscripciones: SuscripcionesGrupo,
  ): Promise<void> {
    const consumidor = this.kafka.consumer({ groupId: grupo });
    await consumidor.connect();
    const topics = [
      ...new Set([...suscripciones.values()].map((s) => s.topic)),
    ];
    await consumidor.subscribe({ topics, fromBeginning: true });
    await consumidor.run({
      autoCommit: false,
      eachMessage: (mensaje) =>
        this.procesar(consumidor, suscripciones, mensaje),
    });
    this.consumidores.push(consumidor);
    this.logger.log(`Grupo "${grupo}" leyendo de ${topics.join(', ')}`);
  }

  private async procesar(
    consumidor: Consumer,
    suscripciones: SuscripcionesGrupo,
    { topic, partition, message }: EachMessagePayload,
  ): Promise<void> {
    const tipo = leerCabecera(message.headers, CABECERA_TIPO_EVENTO);
    const suscripcion = tipo ? suscripciones.get(tipo) : undefined;
    // Un topic lleva varios tipos de evento: los que no interesan se saltan.
    if (tipo && suscripcion) {
      await this.entregar(tipo, suscripcion, message);
    }
    await consumidor.commitOffsets([
      { topic, partition, offset: siguienteOffset(message.offset) },
    ]);
  }

  private async entregar(
    tipo: string,
    { manejador, topic }: Suscripcion,
    message: KafkaMessage,
  ): Promise<void> {
    let payload: unknown;
    try {
      payload = JSON.parse(message.value?.toString() ?? '');
    } catch (error) {
      // Un mensaje que no es JSON no se arregla reintentando.
      await this.enviarADlq(topic, message, error);
      return;
    }

    await this.intentar({
      tipo,
      manejador,
      payload,
      offset: message.offset,
    }).catch((error: unknown) => this.enviarADlq(topic, message, error));
  }

  /**
   * Llama al manejador y, si falla, lo vuelve a intentar hasta
   * `INTENTOS_MAXIMOS` veces. Si se agotan, rechaza con el último error.
   */
  private async intentar(entrega: Entrega, intento = 1): Promise<void> {
    try {
      await entrega.manejador(entrega.payload);
    } catch (error) {
      this.logger.warn(
        `Fallo al procesar ${entrega.tipo} (offset ${entrega.offset}), intento ${intento} de ${INTENTOS_MAXIMOS}`,
      );
      if (intento >= INTENTOS_MAXIMOS) throw error;
      await this.intentar(entrega, intento + 1);
    }
  }

  private async enviarADlq(
    topic: NombreTopic,
    message: KafkaMessage,
    error: unknown,
  ): Promise<void> {
    await this.productor.send({
      topic: topicDlq(topic),
      acks: -1,
      messages: [
        {
          key: message.key,
          value: message.value,
          headers: {
            ...message.headers,
            [CABECERA_ERROR]: describirError(error),
          },
        },
      ],
    });
    this.logger.error(
      `Mensaje con offset ${message.offset} de ${topic} enviado a ${topicDlq(topic)}`,
    );
  }
}
