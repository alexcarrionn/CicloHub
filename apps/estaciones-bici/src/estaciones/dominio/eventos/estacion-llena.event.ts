import { DomainEvent } from '@app/shared';

/**
 * Un usuario ha intentado devolver una bici en la estación y no había ningún
 * anclaje libre (E3-72). Se publica como `EstacionLlena` para que incidencias
 * avise al gestor (E3-112).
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
