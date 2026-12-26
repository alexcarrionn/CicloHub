import {
  crearEventoIntegracion,
  DatosBicicletaAlquilada,
  EVENTOS_INTEGRACION,
} from '@app/contratos';
import { crearMensajeOutbox, MensajeOutboxEntity } from '@app/persistencia';
import { DomainEvent } from '@app/shared';
import { BicicletaAlquiladaEvent } from '../dominio/eventos/bicicleta-alquilada.event';

/** Traduce los eventos de dominio de prestamos al contrato común del Outbox. */
export class MapeadorEventosOutbox {
  static aPersistencia(evento: DomainEvent): MensajeOutboxEntity {
    if (evento instanceof BicicletaAlquiladaEvent) {
      const sobre = crearEventoIntegracion<DatosBicicletaAlquilada>({
        tipo: EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
        ocurridoEn: evento.occurredOn,
        datos: {
          alquilerId: evento.alquilerId,
          bicicletaId: evento.bicicletaId,
          usuarioId: evento.usuarioId,
          gestorId: evento.gestorId,
        },
      });
      // La bici es la clave para ordenar sus eventos de alquiler y devolución.
      return crearMensajeOutbox(sobre, evento.bicicletaId);
    }

    throw new Error(
      `Evento de dominio no admitido por el Outbox de prestamos: ${evento.constructor.name}`,
    );
  }
}
