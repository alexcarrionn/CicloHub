import {
  crearEventoIntegracion,
  DatosAveriaReportada,
  DatosBicicletaAlquilada,
  DatosBicicletaDevuelta,
  DatosLiberarAnclaje,
  EVENTOS_INTEGRACION,
} from '@app/contratos';
import { crearMensajeOutbox, MensajeOutboxEntity } from '@app/persistencia';
import { DomainEvent } from '@app/shared';
import { AveriaReportadaEvent } from '../dominio/eventos/averia-reportada.event';
import { BicicletaAlquiladaEvent } from '../dominio/eventos/bicicleta-alquilada.event';
import { BicicletaDevueltaEvent } from '../dominio/eventos/bicicleta-devuelta.event';
import { LiberarAnclajeEvent } from '../dominio/eventos/liberar-anclaje.event';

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

    if (evento instanceof BicicletaDevueltaEvent) {
      const sobre = crearEventoIntegracion<DatosBicicletaDevuelta>({
        tipo: EVENTOS_INTEGRACION.BICICLETA_DEVUELTA,
        ocurridoEn: evento.occurredOn,
        datos: {
          alquilerId: evento.alquilerId,
          bicicletaId: evento.bicicletaId,
          usuarioId: evento.usuarioId,
          gestorId: evento.gestorId,
          estacionId: evento.estacionId,
          averiada: evento.averiada,
        },
      });
      return crearMensajeOutbox(sobre, evento.bicicletaId);
    }

    if (evento instanceof AveriaReportadaEvent) {
      const sobre = crearEventoIntegracion<DatosAveriaReportada>({
        tipo: EVENTOS_INTEGRACION.AVERIA_REPORTADA,
        ocurridoEn: evento.occurredOn,
        datos: {
          alquilerId: evento.alquilerId,
          bicicletaId: evento.bicicletaId,
          estacionId: evento.estacionId,
          usuarioId: evento.usuarioId,
          gestorId: evento.gestorId,
          descripcion: evento.descripcion,
        },
      });
      return crearMensajeOutbox(sobre, evento.bicicletaId);
    }

    if (evento instanceof LiberarAnclajeEvent) {
      const sobre = crearEventoIntegracion<DatosLiberarAnclaje>({
        tipo: EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
        ocurridoEn: evento.occurredOn,
        datos: {
          intentoId: evento.intentoId,
          alquilerId: evento.alquilerId,
          bicicletaId: evento.bicicletaId,
          estacionId: evento.estacionId,
          gestorId: evento.gestorId,
        },
      });
      return crearMensajeOutbox(sobre, evento.bicicletaId);
    }

    throw new Error(
      `Evento de dominio no admitido por el Outbox de prestamos: ${evento.constructor.name}`,
    );
  }
}
