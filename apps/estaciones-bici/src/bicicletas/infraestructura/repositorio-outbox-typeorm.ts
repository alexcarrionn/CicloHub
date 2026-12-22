import { guardarEnOutbox, MensajeOutboxEntity } from '@app/persistencia';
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
    // Recoger/entregar mantienen bloqueada la fila de la bici hasta el commit;
    // el alta usa un UUID recién creado. Así, MAX + 1 se asigna en serie por bici.
    await guardarEnOutbox(
      this.tabla,
      eventos.map((evento) => MapeadorEventosOutbox.aPersistencia(evento)),
    );
  }
}
