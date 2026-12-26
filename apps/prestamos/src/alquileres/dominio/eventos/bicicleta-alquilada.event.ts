import { DomainEvent } from '@app/shared';

/** El usuario ha iniciado un alquiler de bicicleta. */
export class BicicletaAlquiladaEvent implements DomainEvent {
  constructor(
    readonly alquilerId: string,
    readonly bicicletaId: string,
    readonly usuarioId: string,
    readonly gestorId: string,
    readonly occurredOn: Date,
  ) {}
}
