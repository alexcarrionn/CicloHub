import { DomainEvent } from '@app/shared';

/**
 * La estación no tiene ningún anclaje libre: una devolución o un traslado ha
 * ocupado el último (E3-112), o un usuario no ha podido devolver su bici
 * (E3-72). La bici y el usuario son los de esa operación. Se publica como
 * `EstacionLlena` para que incidencias avise al gestor.
 */
export class EstacionLlenaEvent implements DomainEvent {
  constructor(
    readonly estacionId: string,
    readonly gestorId: string,
    readonly bicicletaId: string,
    readonly usuarioId: string,
    readonly occurredOn: Date,
  ) {}
}
