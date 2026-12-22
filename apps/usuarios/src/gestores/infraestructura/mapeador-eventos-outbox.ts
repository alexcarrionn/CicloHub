import {
  crearEventoIntegracion,
  DatosGestorAutorizado,
  EVENTOS_INTEGRACION,
} from '@app/contratos';
import { crearMensajeOutbox, MensajeOutboxEntity } from '@app/persistencia';
import { DomainEvent } from '@app/shared';
import { GestorAutorizadoEvent } from '../dominio/eventos/gestor-autorizado.event';

/** Convierte los eventos de gestores en mensajes del Outbox. */
export class MapeadorEventosOutbox {
  static aPersistencia(evento: DomainEvent): MensajeOutboxEntity {
    if (evento instanceof GestorAutorizadoEvent) {
      const sobre = crearEventoIntegracion<DatosGestorAutorizado>({
        tipo: EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
        ocurridoEn: evento.occurredOn,
        datos: { gestorId: evento.gestorId, plan: evento.plan },
      });
      // Clave = gestorId: ordena los eventos de un mismo gestor en Kafka.
      return crearMensajeOutbox(sobre, evento.gestorId);
    }

    throw new Error(
      `Evento de dominio no admitido por el Outbox de gestores: ${evento.constructor.name}`,
    );
  }
}
