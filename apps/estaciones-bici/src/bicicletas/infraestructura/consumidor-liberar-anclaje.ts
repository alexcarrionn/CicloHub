import { EVENTOS_INTEGRACION, SERVICIOS } from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { ServicioDevoluciones } from '../aplicacion/servicio-devoluciones';
import { aLiberarAnclaje } from './liberar-anclaje.mapper';

/** Deshace una devolución que prestamos no pudo cerrar (E3-72). */
@Injectable()
export class ConsumidorLiberarAnclaje implements OnModuleInit {
  constructor(
    @Inject(EventBusPort) private readonly eventBus: EventBusPort,
    private readonly servicio: ServicioDevoluciones,
  ) {}

  onModuleInit(): Promise<void> {
    return this.eventBus.subscribe(
      EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
      (payload) => this.recibir(payload),
      SERVICIOS.ESTACIONES_BICI,
    );
  }

  async recibir(payload: unknown): Promise<void> {
    const evento = aLiberarAnclaje(payload);
    const resultado = await this.servicio.liberarAnclaje(evento);
    if (resultado.isLeft()) {
      throw new Error(
        `No se pudo aplicar LiberarAnclaje ${evento.idEvento}: ${resultado.value.errorMessage}`,
      );
    }
  }
}
