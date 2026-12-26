import { EVENTOS_INTEGRACION, SERVICIOS } from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { ServicioProyeccionesAlquileres } from '../aplicacion/servicio-proyecciones-alquileres';
import {
  aBicicletaDadaDeAlta,
  aEstadoBicicletaCambiado,
  aGestorAutorizado,
  aLimitesGestorCambiados,
} from './eventos-alquileres.mapper';

/** Proyecta en prestamos los eventos que publican usuarios y estaciones-bici. */
@Injectable()
export class ConsumidorEventosAlquileres implements OnModuleInit {
  constructor(
    @Inject(EventBusPort) private readonly eventBus: EventBusPort,
    private readonly proyecciones: ServicioProyeccionesAlquileres,
  ) {}

  async onModuleInit(): Promise<void> {
    await Promise.all([
      this.eventBus.subscribe(
        EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
        (payload) => this.recibirAltaBicicleta(payload),
        SERVICIOS.PRESTAMOS,
      ),
      this.eventBus.subscribe(
        EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
        (payload) => this.recibirCambioEstado(payload),
        SERVICIOS.PRESTAMOS,
      ),
      this.eventBus.subscribe(
        EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
        (payload) => this.recibirGestorAutorizado(payload),
        SERVICIOS.PRESTAMOS,
      ),
      this.eventBus.subscribe(
        EVENTOS_INTEGRACION.LIMITES_GESTOR_CAMBIADOS,
        (payload) => this.recibirCambioLimites(payload),
        SERVICIOS.PRESTAMOS,
      ),
    ]);
  }

  private async recibirAltaBicicleta(payload: unknown): Promise<void> {
    await this.proyecciones.registrarBicicletaDadaDeAlta(
      aBicicletaDadaDeAlta(payload),
    );
  }

  private async recibirCambioEstado(payload: unknown): Promise<void> {
    const resultado = await this.proyecciones.cambiarEstadoBicicleta(
      aEstadoBicicletaCambiado(payload),
    );
    if (resultado.isLeft()) {
      throw new Error(
        `No se pudo proyectar EstadoBicicletaCambiado: ${resultado.value.errorMessage}`,
      );
    }
  }

  private async recibirGestorAutorizado(payload: unknown): Promise<void> {
    await this.proyecciones.registrarGestorAutorizado(
      aGestorAutorizado(payload),
    );
  }

  private async recibirCambioLimites(payload: unknown): Promise<void> {
    await this.proyecciones.cambiarLimitesGestor(
      aLimitesGestorCambiados(payload),
    );
  }
}
