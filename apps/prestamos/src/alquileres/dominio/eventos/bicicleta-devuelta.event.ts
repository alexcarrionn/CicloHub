import { DomainEvent } from '@app/shared';

/** El usuario ha devuelto la bici y el alquiler queda cerrado (E3-72). */
export class BicicletaDevueltaEvent implements DomainEvent {
  constructor(
    readonly alquilerId: string,
    readonly bicicletaId: string,
    readonly usuarioId: string,
    readonly gestorId: string,
    readonly estacionId: string,
    readonly averiada: boolean,
    readonly occurredOn: Date,
  ) {}
}
