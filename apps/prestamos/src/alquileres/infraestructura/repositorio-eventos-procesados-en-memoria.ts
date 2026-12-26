import {
  EventoProcesable,
  RegistroEventosProcesados,
} from '../aplicacion/registro-eventos-procesados';

/** Doble en memoria del registro idempotente de eventos de integración. */
export class RepositorioEventosProcesadosEnMemoria extends RegistroEventosProcesados {
  private readonly idsProcesados = new Set<string>();

  get cantidad(): number {
    return this.idsProcesados.size;
  }

  registrar({ idEvento }: EventoProcesable): Promise<boolean> {
    if (this.idsProcesados.has(idEvento)) {
      return Promise.resolve(false);
    }
    this.idsProcesados.add(idEvento);
    return Promise.resolve(true);
  }
}
