import { DomainEvent } from '@app/shared';

/** Un gestor ha dado de alta una bicicleta. */
export class BicicletaDadaDeAltaEvent implements DomainEvent {
  constructor(
    readonly bicicletaId: string,
    readonly gestorId: string,
    readonly occurredOn: Date,
  ) {}
}
