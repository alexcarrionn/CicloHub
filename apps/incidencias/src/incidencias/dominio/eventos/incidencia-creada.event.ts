import { DomainEvent } from '@app/shared';

/**
 * Se ha abierto una incidencia porque un usuario devolvió una bici averiada.
 *
 * Con Event Sourcing este evento no es solo un aviso: es lo que se guarda en
 * KurrentDB y de él sale el estado de la incidencia al rehidratarla.
 */
export class IncidenciaCreadaEvent implements DomainEvent {
  constructor(
    readonly incidenciaId: string,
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
