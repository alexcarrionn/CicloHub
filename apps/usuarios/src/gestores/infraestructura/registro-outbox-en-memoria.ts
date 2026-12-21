import type { DomainEvent } from '@app/shared';
import { RegistroOutbox } from '../aplicacion/registro-outbox';

/** Para las pruebas: guarda los eventos para poder comprobarlos. */
export class RegistroOutboxEnMemoria extends RegistroOutbox {
  readonly eventos: DomainEvent[] = [];

  guardarEventos(eventos: DomainEvent[]): Promise<void> {
    this.eventos.push(...eventos);
    return Promise.resolve();
  }
}
