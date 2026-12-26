import { EVENTOS_INTEGRACION, SERVICIOS } from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { ServicioBicicletaAlquilada } from '../aplicacion/servicio-bicicleta-alquilada';
import { aBicicletaAlquilada } from './bicicleta-alquilada.mapper';

/** Aplica en estaciones-bici el alquiler confirmado por prestamos. */
@Injectable()
export class ConsumidorBicicletaAlquilada implements OnModuleInit {
  constructor(
    @Inject(EventBusPort) private readonly eventBus: EventBusPort,
    private readonly servicio: ServicioBicicletaAlquilada,
  ) {}

  onModuleInit(): Promise<void> {
    return this.eventBus.subscribe(
      EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
      (payload) => this.recibir(payload),
      SERVICIOS.ESTACIONES_BICI,
    );
  }

  async recibir(payload: unknown): Promise<void> {
    const evento = aBicicletaAlquilada(payload);
    const resultado = await this.servicio.aplicar(evento);
    if (resultado.isLeft()) {
      throw new Error(
        `No se pudo aplicar BicicletaAlquilada ${evento.idEvento}: ${resultado.value.errorMessage}`,
      );
    }
  }
}
