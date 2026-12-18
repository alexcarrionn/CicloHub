import { DomainEvent } from '@app/shared';
import { EstadoBici } from '../estado-bici';

/**
 * La bicicleta ha cambiado de estado, por ejemplo al recogerla para llevarla a
 * otra estación (E3-132). Es el que se publicará como `EstadoBicicletaCambiado`
 * para que prestamos sepa si se puede alquilar.
 */
export class EstadoBicicletaCambiadoEvent implements DomainEvent {
  constructor(
    readonly bicicletaId: string,
    readonly gestorId: string,
    readonly estadoAnterior: EstadoBici,
    readonly estadoNuevo: EstadoBici,
    readonly occurredOn: Date,
  ) {}
}
