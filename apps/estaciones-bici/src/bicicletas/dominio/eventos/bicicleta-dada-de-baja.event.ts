import { DomainEvent } from '@app/shared';

/** Un gestor ha dado de baja una bicicleta. */
export class BicicletaDadaDeBajaEvent implements DomainEvent {
  constructor(
    readonly bicicletaId: string,
    readonly gestorId: string,
    readonly occurredOn: Date,
  ) {}
}
