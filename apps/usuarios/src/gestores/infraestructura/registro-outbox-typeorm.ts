import { guardarEnOutbox, MensajeOutboxEntity } from '@app/persistencia';
import type { DomainEvent } from '@app/shared';
import { Repository } from 'typeorm';
import { RegistroOutbox } from '../aplicacion/registro-outbox';
import { MapeadorEventosOutbox } from './mapeador-eventos-outbox';

/** Guarda los mensajes del Outbox con el repositorio de la transacción activa. */
export class RegistroOutboxTypeorm extends RegistroOutbox {
  constructor(private readonly tabla: Repository<MensajeOutboxEntity>) {
    super();
  }

  async guardarEventos(eventos: DomainEvent[]): Promise<void> {
    // La clave es el id de un gestor recién creado o actualizado: nadie más escribe con
    // ella a la vez, estando la fila bloqueada mediante SELECT ... FOR UPDATE (findByIdParaActualizar) hasta el commit.
    await guardarEnOutbox(
      this.tabla,
      eventos.map((evento) => MapeadorEventosOutbox.aPersistencia(evento)),
    );
  }
}
