import { DomainEvent } from '@app/shared';
import { RegistroOutboxAlquileres } from '../aplicacion/registro-outbox-alquileres';

/** Doble de pruebas que conserva los eventos entregados al Outbox. */
export class RegistroOutboxAlquileresEnMemoria extends RegistroOutboxAlquileres {
  readonly eventos: DomainEvent[] = [];

  guardarEventos(eventos: DomainEvent[]): Promise<void> {
    this.eventos.push(...eventos);
    return Promise.resolve();
  }
}
