import {
  crearEventoIntegracion,
  DatosBicicletaDadaDeAlta,
  DatosEstadoBicicletaCambiado,
  EVENTOS_INTEGRACION,
  TOPIC_DE_EVENTO,
} from '@app/contratos';
import { DomainEvent } from '@app/shared';
import { MensajeOutboxEntity } from '@app/persistencia';
import { BicicletaDadaDeAltaEvent } from '../dominio/eventos/bicicleta-dada-de-alta.event';
import { EstadoBicicletaCambiadoEvent } from '../dominio/eventos/estado-bicicleta-cambiado.event';

/** Convierte eventos de bicicleta en mensajes durables para su publicación. */
export class MapeadorEventosOutbox {
  static aPersistencia(
    evento: DomainEvent,
    secuencia = '1',
  ): MensajeOutboxEntity {
    if (evento instanceof BicicletaDadaDeAltaEvent) {
      const sobre = crearEventoIntegracion<DatosBicicletaDadaDeAlta>({
        tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
        ocurridoEn: evento.occurredOn,
        datos: {
          bicicletaId: evento.bicicletaId,
          gestorId: evento.gestorId,
        },
      });

      return this.crearMensaje(sobre, evento.bicicletaId, secuencia);
    }

    if (evento instanceof EstadoBicicletaCambiadoEvent) {
      const sobre = crearEventoIntegracion<DatosEstadoBicicletaCambiado>({
        tipo: EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
        ocurridoEn: evento.occurredOn,
        datos: {
          bicicletaId: evento.bicicletaId,
          gestorId: evento.gestorId,
          estadoAnterior: evento.estadoAnterior,
          estadoNuevo: evento.estadoNuevo,
        },
      });

      return this.crearMensaje(sobre, evento.bicicletaId, secuencia);
    }

    throw new Error(
      `Evento de dominio no admitido por el Outbox de bicicletas: ${evento.constructor.name}`,
    );
  }

  private static crearMensaje(
    sobre: ReturnType<typeof crearEventoIntegracion>,
    clave: string,
    secuencia: string,
  ): MensajeOutboxEntity {
    const mensaje = new MensajeOutboxEntity();
    mensaje.idEvento = sobre.idEvento;
    mensaje.tipo = sobre.tipo;
    mensaje.topic = TOPIC_DE_EVENTO[sobre.tipo];
    mensaje.clave = clave;
    mensaje.secuencia = secuencia;
    mensaje.payload = sobre;
    mensaje.publicadoEn = null;
    mensaje.intentos = 0;
    mensaje.ultimoError = null;
    return mensaje;
  }
}
