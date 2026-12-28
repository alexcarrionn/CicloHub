import {
  crearEventoIntegracion,
  DatosBicicletaDadaDeAlta,
  DatosBicicletaDadaDeBaja,
  DatosEstacionLlena,
  DatosEstadoBicicletaCambiado,
  EVENTOS_INTEGRACION,
} from '@app/contratos';
import { DomainEvent } from '@app/shared';
import { crearMensajeOutbox, MensajeOutboxEntity } from '@app/persistencia';
import { EstacionLlenaEvent } from '../../estaciones/dominio/eventos/estacion-llena.event';
import { BicicletaDadaDeAltaEvent } from '../dominio/eventos/bicicleta-dada-de-alta.event';
import { EstadoBicicletaCambiadoEvent } from '../dominio/eventos/estado-bicicleta-cambiado.event';
import { BicicletaDadaDeBajaEvent } from '../dominio/eventos/bicicleta-dada-de-baja.event';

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

      return crearMensajeOutbox(sobre, evento.bicicletaId, secuencia);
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

      return crearMensajeOutbox(sobre, evento.bicicletaId, secuencia);
    }

    if (evento instanceof BicicletaDadaDeBajaEvent) {
      const sobre = crearEventoIntegracion<DatosBicicletaDadaDeBaja>({
        tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_BAJA,
        ocurridoEn: evento.occurredOn,
        datos: {
          bicicletaId: evento.bicicletaId,
          gestorId: evento.gestorId,
        },
      });

      return crearMensajeOutbox(sobre, evento.bicicletaId, secuencia);
    }

    if (evento instanceof EstacionLlenaEvent) {
      const sobre = crearEventoIntegracion<DatosEstacionLlena>({
        tipo: EVENTOS_INTEGRACION.ESTACION_LLENA,
        ocurridoEn: evento.occurredOn,
        datos: {
          estacionId: evento.estacionId,
          gestorId: evento.gestorId,
          bicicletaId: evento.bicicletaId,
          usuarioId: evento.usuarioId,
        },
      });

      // Clave por estación: así se ordenan los avisos de una misma estación.
      return crearMensajeOutbox(sobre, evento.estacionId, secuencia);
    }

    throw new Error(
      `Evento de dominio no admitido por el Outbox de bicicletas: ${evento.constructor.name}`,
    );
  }
}
