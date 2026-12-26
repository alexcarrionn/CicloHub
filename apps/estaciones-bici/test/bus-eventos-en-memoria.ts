import { EventBusPort, ManejadorEventoIntegracion } from '@app/shared';

/** Adaptador de pruebas: registra suscripciones sin conectar un broker Kafka. */
export class BusEventosEnMemoria extends EventBusPort {
  private readonly manejadores = new Map<string, ManejadorEventoIntegracion>();

  readonly gruposPorEvento = new Map<string, string>();

  readonly publicaciones: { tipo: string; payload: unknown; clave: string }[] =
    [];

  publish(tipo: string, payload: unknown, clave: string): Promise<void> {
    this.publicaciones.push({ tipo, payload, clave });
    return Promise.resolve();
  }

  subscribe(
    tipo: string,
    manejador: ManejadorEventoIntegracion,
    consumidor: string,
  ): Promise<void> {
    this.manejadores.set(tipo, manejador);
    this.gruposPorEvento.set(tipo, consumidor);
    return Promise.resolve();
  }

  entregar(tipo: string, payload: unknown): Promise<void> {
    const manejador = this.manejadores.get(tipo);
    if (manejador === undefined) {
      return Promise.reject(new Error(`No hay suscriptor para ${tipo}`));
    }
    return manejador(payload);
  }
}
