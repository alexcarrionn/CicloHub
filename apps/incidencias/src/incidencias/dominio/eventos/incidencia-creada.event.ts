import { DomainEvent } from '@app/shared';
import { TipoIncidencia } from '../tipo-incidencia';

/**
 * Se ha abierto una incidencia: un usuario devolvió una bici averiada o una
 * estación se quedó sin anclajes libres.
 *
 * Con Event Sourcing este evento no es solo un aviso: es lo que se guarda en
 * KurrentDB y de él sale el estado de la incidencia al rehidratarla.
 */
export class IncidenciaCreadaEvent implements DomainEvent {
  constructor(
    readonly incidenciaId: string,
    readonly tipo: TipoIncidencia,
    readonly gestorId: string,
    readonly bicicletaId: string,
    readonly estacionId: string,
    readonly usuarioId: string,
    readonly descripcion: string,
    readonly occurredOn: Date,
  ) {}
}

/** Eventos que forman el historial de una incidencia. */
export type EventoIncidencia = IncidenciaCreadaEvent;
