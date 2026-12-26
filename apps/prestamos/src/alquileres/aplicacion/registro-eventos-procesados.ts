/** Resultado del registro idempotente de un evento de integración. */
export interface EventoProcesable {
  idEvento: string;
  tipo: string;
}

/** Puerto para registrar eventos consumidos dentro de la transacción local. */
export abstract class RegistroEventosProcesados {
  /** Devuelve `true` si es nuevo y `false` si ya se había procesado. */
  abstract registrar(evento: EventoProcesable): Promise<boolean>;
}
