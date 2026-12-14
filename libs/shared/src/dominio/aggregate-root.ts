import { DomainEvent } from './domain-event';
import { Entity } from './entity';
import { UniqueEntityID } from './unique-entity-id';

/**
 * Raíz de un agregado: la entidad que protege las reglas de negocio de su
 * grupo de objetos y registra los eventos de dominio que se producen.
 *
 * Los eventos se acumulan mientras dura la operación. El servicio de
 * aplicación los saca con `pullDomainEvents()` después de guardar el agregado
 * y los publica; así no se anuncia nada que no se haya llegado a guardar.
 */
export abstract class AggregateRoot<T> extends Entity<T> {
  private domainEvents: DomainEvent[] = [];

  protected constructor(props: T, id?: UniqueEntityID) {
    super(props, id);
  }

  protected addDomainEvent(event: DomainEvent): void {
    this.domainEvents.push(event);
  }

  /** Devuelve los eventos pendientes y vacía la lista. */
  pullDomainEvents(): DomainEvent[] {
    const events = [...this.domainEvents];
    this.domainEvents = [];
    return events;
  }
}
