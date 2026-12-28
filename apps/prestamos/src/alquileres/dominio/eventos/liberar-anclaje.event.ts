import { DomainEvent } from '@app/shared';

/**
 * Compensación (E3-72): estaciones-bici ya ancló la bici, pero prestamos no ha
 * podido cerrar el alquiler. Con este evento estaciones-bici deshace la
 * devolución y el alquiler sigue abierto. No hay transacciones distribuidas.
 */
export class LiberarAnclajeEvent implements DomainEvent {
  constructor(
    /** El intento de devolución que hay que deshacer, y solo ese. */
    readonly intentoId: string,
    readonly alquilerId: string,
    readonly bicicletaId: string,
    readonly estacionId: string,
    readonly gestorId: string,
    readonly occurredOn: Date,
  ) {}
}
