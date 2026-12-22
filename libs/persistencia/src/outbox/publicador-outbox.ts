import {
  EVENTOS_INTEGRACION,
  NombreEventoIntegracion,
  TOPIC_DE_EVENTO,
} from '@app/contratos';
import { EventBusPort } from '@app/shared';
import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { MensajeOutboxEntity } from '../mensaje-outbox.entity';

const INTERVALO_POLLING_MS = 1_000;
const RETRASO_MAXIMO_MS = 30_000;
const MAXIMO_EXPONENTE_REINTENTO = 5;
const TAMANO_LOTE = 100;
const LONGITUD_MAXIMA_ERROR = 1_000;

function esNombreEventoIntegracion(
  tipo: string,
): tipo is NombreEventoIntegracion {
  return Object.values(EVENTOS_INTEGRACION).some((nombre) => nombre === tipo);
}

function describirError(error: unknown): string {
  const mensaje =
    error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return mensaje.slice(0, LONGITUD_MAXIMA_ERROR);
}

function retrasoDeReintento(intentos: number): number {
  const exponente = Math.min(intentos - 1, MAXIMO_EXPONENTE_REINTENTO);
  return Math.min(INTERVALO_POLLING_MS * 2 ** exponente, RETRASO_MAXIMO_MS);
}

/**
 * Relay de polling: publica filas confirmadas y las marca tras el ACK de Kafka.
 * Lo comparten los servicios con Outbox (estaciones-bici y usuarios): cada uno
 * lo registra en su propio proceso, contra su propia tabla `outbox`.
 */
@Injectable()
export class PublicadorOutbox implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PublicadorOutbox.name);

  private activo = false;

  private cicloEnMarcha = false;

  private fallosDeLectura = 0;

  private temporizador: NodeJS.Timeout | undefined;

  private cicloActual: Promise<void> | undefined;

  constructor(
    @InjectRepository(MensajeOutboxEntity)
    private readonly outbox: Repository<MensajeOutboxEntity>,
    @Inject(EventBusPort)
    private readonly eventBus: EventBusPort,
  ) {}

  onModuleInit(): void {
    this.activo = true;
    this.programar(0);
  }

  async onModuleDestroy(): Promise<void> {
    this.activo = false;
    if (this.temporizador !== undefined) {
      clearTimeout(this.temporizador);
      this.temporizador = undefined;
    }
    await this.cicloActual;
  }

  /** Ejecuta una lectura ordenada; devuelve el retraso hasta el siguiente ciclo. */
  async publicarPendientes(): Promise<number> {
    const pendientes = await this.outbox.find({
      where: { publicadoEn: IsNull() },
      order: { clave: 'ASC', secuencia: 'ASC' },
      take: TAMANO_LOTE,
    });

    return this.procesarLote(pendientes);
  }

  private async procesarLote(
    pendientes: MensajeOutboxEntity[],
    indice = 0,
  ): Promise<number> {
    const mensaje = pendientes[indice];
    if (mensaje === undefined) {
      return INTERVALO_POLLING_MS;
    }

    try {
      const tipo = this.validarContrato(mensaje);
      await this.eventBus.publish(tipo, mensaje.payload, mensaje.clave);

      const resultado = await this.outbox.update(
        { idEvento: mensaje.idEvento },
        { publicadoEn: new Date(), ultimoError: null },
      );
      if (resultado.affected !== 1) {
        throw new Error('No se pudo marcar el mensaje Outbox como publicado');
      }
    } catch (error) {
      const intentos = mensaje.intentos + 1;
      await this.outbox.increment(
        { idEvento: mensaje.idEvento },
        'intentos',
        1,
      );
      await this.outbox.update(
        { idEvento: mensaje.idEvento },
        { ultimoError: describirError(error) },
      );
      this.logger.warn(
        `Publicación pendiente para ${mensaje.tipo} (${mensaje.idEvento}); intento ${intentos}`,
      );
      // Se detiene el lote para conservar el orden de los mensajes pendientes.
      return retrasoDeReintento(intentos);
    }

    return this.procesarLote(pendientes, indice + 1);
  }

  private validarContrato(
    mensaje: MensajeOutboxEntity,
  ): NombreEventoIntegracion {
    if (!esNombreEventoIntegracion(mensaje.tipo)) {
      throw new Error(`Tipo de evento Outbox desconocido: ${mensaje.tipo}`);
    }
    if (TOPIC_DE_EVENTO[mensaje.tipo] !== mensaje.topic) {
      throw new Error(`Topic no coincide con el contrato de ${mensaje.tipo}`);
    }
    return mensaje.tipo;
  }

  private programar(retrasoMs: number): void {
    if (!this.activo) {
      return;
    }
    this.temporizador = setTimeout(() => {
      this.temporizador = undefined;
      this.cicloActual = this.ejecutarCiclo();
    }, retrasoMs);
  }

  private async ejecutarCiclo(): Promise<void> {
    if (!this.activo || this.cicloEnMarcha) {
      return;
    }
    this.cicloEnMarcha = true;
    let retrasoMs = INTERVALO_POLLING_MS;
    try {
      retrasoMs = await this.publicarPendientes();
      this.fallosDeLectura = 0;
    } catch (error) {
      this.fallosDeLectura += 1;
      this.logger.error(
        `No se pudo consultar o actualizar el Outbox (intento ${this.fallosDeLectura}; ${describirError(error)})`,
      );
      retrasoMs = retrasoDeReintento(this.fallosDeLectura);
    } finally {
      this.cicloEnMarcha = false;
      this.programar(retrasoMs);
    }
  }
}
