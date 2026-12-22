import { EVENTOS_INTEGRACION, SERVICIOS } from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ServicioIncidencias } from '../aplicacion/servicio-incidencias';
import { aAveriaRecibida } from './averia-reportada.mapper';

/**
 * Escucha `AveriaReportada` (lo publica prestamos al devolver una bici
 * averiada) y abre la incidencia.
 *
 * Se suscribe en `onModuleInit` porque el consumidor de Kafka empieza a leer
 * al terminar el arranque y después ya no admite suscripciones nuevas.
 */
@Injectable()
export class ConsumidorAveriaReportada implements OnModuleInit {
  private readonly logger = new Logger(ConsumidorAveriaReportada.name);

  constructor(
    private readonly eventBus: EventBusPort,
    private readonly servicio: ServicioIncidencias,
  ) {}

  onModuleInit(): Promise<void> {
    return this.eventBus.subscribe(
      EVENTOS_INTEGRACION.AVERIA_REPORTADA,
      (payload) => this.recibir(payload),
      SERVICIOS.INCIDENCIAS,
    );
  }

  /**
   * Si termina sin error, Kafka da el mensaje por procesado. Si los datos no
   * son válidos se lanza un error para que el mensaje acabe en la DLQ en vez
   * de perderse sin dejar rastro.
   */
  async recibir(payload: unknown): Promise<void> {
    const averia = aAveriaRecibida(payload);
    const resultado = await this.servicio.registrarAveria(averia);
    if (resultado.isLeft()) {
      throw new Error(
        `AveriaReportada ${averia.idEvento} no válida: ${resultado.value.errorMessage}`,
      );
    }
    if (resultado.value === 'YA_REGISTRADA') {
      this.logger.log(
        `AveriaReportada ${averia.idEvento} repetida: la incidencia ya existía`,
      );
    }
  }
}
