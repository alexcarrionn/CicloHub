import {
  EventoProcesable,
  RegistroEventosProcesados,
} from '../aplicacion/registro-eventos-procesados';

/** Registro en memoria para probar la deduplicación de eventos recibidos. */
export class RepositorioEventosProcesadosEnMemoria extends RegistroEventosProcesados {
  private readonly tiposPorId = new Map<string, string>();

  get cantidad(): number {
    return this.tiposPorId.size;
  }

  yaProcesado(idEvento: string): Promise<boolean> {
    return Promise.resolve(this.tiposPorId.has(idEvento));
  }

  registrar({ idEvento, tipo }: EventoProcesable): Promise<boolean> {
    if (this.tiposPorId.has(idEvento)) {
      return Promise.resolve(false);
    }
    this.tiposPorId.set(idEvento, tipo);
    return Promise.resolve(true);
  }
}
