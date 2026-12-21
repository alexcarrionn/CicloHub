import { DomainEvent } from '@app/shared';
import { NombrePlan } from '../plan';

/**
 * El admin ha autorizado la solicitud y el gestor ya existe (E3-85). Es el que
 * se publicará como `GestorAutorizado` para que estaciones-bici sepa su plan.
 */
export class GestorAutorizadoEvent implements DomainEvent {
  constructor(
    readonly gestorId: string,
    readonly plan: NombrePlan,
    readonly occurredOn: Date,
  ) {}
}
