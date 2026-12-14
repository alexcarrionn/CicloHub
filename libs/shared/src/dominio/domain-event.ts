/**
 * Algo que ha pasado en el dominio y que interesa a otras partes del sistema.
 *
 * Se nombra en pasado (`BicicletaAlquiladaEvent`, `EstacionLlenaEvent`) y
 * lleva como mínimo el instante en que ocurrió. Cada evento añade los datos
 * que necesite quien lo escuche, normalmente el id del agregado.
 */
export interface DomainEvent {
  readonly occurredOn: Date;
}
