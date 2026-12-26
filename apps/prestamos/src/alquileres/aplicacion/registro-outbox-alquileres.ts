import { DomainEvent } from '@app/shared';

/** Puerto para guardar los eventos del alquiler en el Outbox transaccional. */
export abstract class RegistroOutboxAlquileres {
  abstract guardarEventos(eventos: DomainEvent[]): Promise<void>;
}
