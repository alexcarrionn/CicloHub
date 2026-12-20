import type { DomainEvent } from '@app/shared';

/** Puerto para guardar los eventos del dominio dentro de la transacción activa. */
export abstract class RegistroOutboxTransaccional {
  abstract guardarEventos(eventos: DomainEvent[]): Promise<void>;
}
