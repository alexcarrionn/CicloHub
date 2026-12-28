import { EVENTOS_INTEGRACION, SERVICIOS } from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ServicioIncidencias } from '../aplicacion/servicio-incidencias';
import { aEstacionLlenaRecibida } from './estacion-llena.mapper';

/**
 * Escucha `EstacionLlena` y abre la incidencia para el gestor.
 *
 * Se suscribe en `onModuleInit` por lo mismo que `ConsumidorAveriaReportada`:
 * después del arranque el bus ya no admite suscripciones nuevas.
 */
@Injectable()
export class ConsumidorEstacionLlena implements OnModuleInit {
  private readonly logger = new Logger(ConsumidorEstacionLlena.name);

  constructor(
    private readonly eventBus: EventBusPort,
    private readonly servicio: ServicioIncidencias,
  ) {}

  onModuleInit(): Promise<void> {
    return this.eventBus.subscribe(
      EVENTOS_INTEGRACION.ESTACION_LLENA,
      (payload) => this.recibir(payload),
      SERVICIOS.INCIDENCIAS,
    );
  }

  /**
   * Si termina sin error, Kafka da el mensaje por procesado. Si los datos no
   * son válidos se lanza un error para que el mensaje acabe en la DLQ.
   */
  async recibir(payload: unknown): Promise<void> {
    const aviso = aEstacionLlenaRecibida(payload);
    const resultado = await this.servicio.registrarEstacionLlena(aviso);
    if (resultado.isLeft()) {
      throw new Error(
        `EstacionLlena ${aviso.idEvento} no válida: ${resultado.value.errorMessage}`,
      );
    }
    if (resultado.value === 'YA_REGISTRADA') {
      this.logger.log(
        `EstacionLlena ${aviso.idEvento}: la estación ya tenía una incidencia abierta`,
      );
    }
  }
}
