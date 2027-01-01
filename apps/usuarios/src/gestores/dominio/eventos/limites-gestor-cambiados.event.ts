import { DomainEvent } from '@app/shared';

/**
 * Evento emitido cuando un gestor cambia los límites de uso diario o semanal (E3-86).
 */
export class LimitesGestorCambiadosEvent implements DomainEvent {
  constructor(
    readonly gestorId: string,
    readonly limiteDiarioAntiguo: number | null,
    readonly limiteDiarioNuevo: number | null,
    readonly limiteSemanalAntiguo: number | null,
    readonly limiteSemanalNuevo: number | null,
    readonly occurredOn: Date,
  ) {}
}
