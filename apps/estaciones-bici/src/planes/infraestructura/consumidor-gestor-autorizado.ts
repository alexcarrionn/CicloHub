import { EVENTOS_INTEGRACION, SERVICIOS } from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { ServicioPlanes } from '../aplicacion/servicio-planes';
import { aGestorAutorizado } from './gestor-autorizado.mapper';

/** Guarda el plan de cada gestor que autoriza el admin en usuarios. */
@Injectable()
export class ConsumidorGestorAutorizado implements OnModuleInit {
  constructor(
    @Inject(EventBusPort) private readonly eventBus: EventBusPort,
    private readonly servicio: ServicioPlanes,
  ) {}

  onModuleInit(): Promise<void> {
    return this.eventBus.subscribe(
      EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
      (payload) => this.recibir(payload),
      SERVICIOS.ESTACIONES_BICI,
    );
  }

  async recibir(payload: unknown): Promise<void> {
    await this.servicio.registrarGestorAutorizado(aGestorAutorizado(payload));
  }
}
