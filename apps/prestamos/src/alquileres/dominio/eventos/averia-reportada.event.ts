import { DomainEvent } from '@app/shared';

/**
 * Al devolver la bici el usuario ha avisado de que está averiada (E3-72).
 * incidencias crea con él la incidencia (E3-18).
 */
export class AveriaReportadaEvent implements DomainEvent {
  constructor(
    readonly alquilerId: string,
    readonly bicicletaId: string,
    readonly estacionId: string,
    readonly usuarioId: string,
    readonly gestorId: string,
    readonly descripcion: string,
    readonly occurredOn: Date,
  ) {}
}
