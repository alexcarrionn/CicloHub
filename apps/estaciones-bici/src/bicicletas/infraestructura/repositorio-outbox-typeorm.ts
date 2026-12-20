import { MensajeOutboxEntity } from '@app/persistencia';
import type { DomainEvent } from '@app/shared';
import { Repository } from 'typeorm';
import { RegistroOutboxTransaccional } from '../aplicacion/registro-outbox-transaccional';
import { MapeadorEventosOutbox } from './mapeador-eventos-outbox';

/** Guarda mensajes Outbox usando el repositorio de la transacción activa. */
export class RepositorioOutboxTypeorm extends RegistroOutboxTransaccional {
  constructor(private readonly tabla: Repository<MensajeOutboxEntity>) {
    super();
  }

  async guardarEventos(eventos: DomainEvent[]): Promise<void> {
    if (eventos.length === 0) {
      return;
    }

    await this.tabla.save(
      eventos.map((evento) => MapeadorEventosOutbox.aPersistencia(evento)),
    );
  }
}
