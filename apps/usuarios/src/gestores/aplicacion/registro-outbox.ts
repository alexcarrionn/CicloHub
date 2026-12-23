import type { DomainEvent } from '@app/shared';

/**
 * Puerto para guardar los eventos del dominio en el Outbox, dentro de la
 * transacción activa. Un relay aparte los publica después en Kafka.
 */
export abstract class RegistroOutbox {
  abstract guardarEventos(eventos: DomainEvent[]): Promise<void>;
}
