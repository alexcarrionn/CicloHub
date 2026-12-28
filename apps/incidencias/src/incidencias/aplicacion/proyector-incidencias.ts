import { Injectable } from '@nestjs/common';
import { EstadoIncidencia } from '../dominio/estado-incidencia';
import { EventoIncidencia } from '../dominio/eventos/incidencia-creada.event';
import { VistaIncidencias } from './vista-incidencias';

/**
 * Proyector: aplica cada evento guardado al modelo de lectura. No decide nada
 * de negocio, solo traduce eventos a la vista que consulta el gestor.
 */
@Injectable()
export class ProyectorIncidencias {
  constructor(private readonly vista: VistaIncidencias) {}

  /** Este cuatrimestre el único evento es `IncidenciaCreada`. */
  proyectar(evento: EventoIncidencia): Promise<void> {
    return this.vista.guardar({
      id: evento.incidenciaId,
      tipo: evento.tipo,
      gestorId: evento.gestorId,
      bicicletaId: evento.bicicletaId,
      estacionId: evento.estacionId,
      usuarioId: evento.usuarioId,
      descripcion: evento.descripcion,
      estado: EstadoIncidencia.ABIERTA,
      creadaEn: evento.occurredOn,
    });
  }

  /** Borra la vista antes de reproducir todos los eventos. */
  vaciar(): Promise<void> {
    return this.vista.vaciar();
  }
}
