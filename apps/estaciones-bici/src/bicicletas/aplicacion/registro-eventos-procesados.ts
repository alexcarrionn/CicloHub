export interface EventoProcesable {
  idEvento: string;
  tipo: string;
}

/** Registro idempotente transaccional de eventos de integración consumidos. */
export abstract class RegistroEventosProcesados {
  abstract yaProcesado(idEvento: string): Promise<boolean>;

  /** Devuelve `true` si el id se insertó y `false` si otra entrega ganó. */
  abstract registrar(evento: EventoProcesable): Promise<boolean>;
}
