import type { DomainEvent } from '@app/shared';
import { RegistroOutboxTransaccional } from '../aplicacion/registro-outbox-transaccional';

/** Doble de pruebas que conserva los eventos entregados al Outbox. */
export class RepositorioOutboxEnMemoria extends RegistroOutboxTransaccional {
  readonly eventos: DomainEvent[] = [];

  guardarEventos(eventos: DomainEvent[]): Promise<void> {
    this.eventos.push(...eventos);
    return Promise.resolve();
  }

  limpiar(): void {
    this.eventos.length = 0;
  }
}
