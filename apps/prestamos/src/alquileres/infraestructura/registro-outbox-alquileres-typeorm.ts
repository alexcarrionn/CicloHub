import { guardarEnOutbox, MensajeOutboxEntity } from '@app/persistencia';
import { DomainEvent } from '@app/shared';
import { Repository } from 'typeorm';
import { RegistroOutboxAlquileres } from '../aplicacion/registro-outbox-alquileres';
import { MapeadorEventosOutbox } from './mapeador-eventos-outbox';

/** Guarda los mensajes Outbox usando el repositorio de la transacción activa. */
export class RegistroOutboxAlquileresTypeorm extends RegistroOutboxAlquileres {
  constructor(private readonly tabla: Repository<MensajeOutboxEntity>) {
    super();
  }

  guardarEventos(eventos: DomainEvent[]): Promise<void> {
    return guardarEnOutbox(
      this.tabla,
      eventos.map((evento) => MapeadorEventosOutbox.aPersistencia(evento)),
    );
  }
}
