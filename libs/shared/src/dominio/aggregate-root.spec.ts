import { AggregateRoot } from './aggregate-root';
import { DomainEvent } from './domain-event';
import { Entity } from './entity';
import { UniqueEntityID } from './unique-entity-id';

interface EventoEstacionPrueba extends DomainEvent {
  readonly tipo: 'EstacionCreada' | 'EstacionCerrada';
  readonly estacionId: string;
}

function eventoEstacion(
  tipo: EventoEstacionPrueba['tipo'],
  estacionId: string,
): EventoEstacionPrueba {
  return { tipo, estacionId, occurredOn: new Date() };
}

interface EstacionPruebaProps {
  abierta: boolean;
}

/** Agregado mínimo para probar la clase base */
class EstacionPrueba extends AggregateRoot<EstacionPruebaProps> {
  static create(id?: UniqueEntityID): EstacionPrueba {
    const estacion = new EstacionPrueba({ abierta: true }, id);
    estacion.addDomainEvent(
      eventoEstacion('EstacionCreada', estacion.id.value),
    );
    return estacion;
  }

  static reconstruir(id: UniqueEntityID): EstacionPrueba {
    return new EstacionPrueba({ abierta: true }, id);
  }

  cerrar(): void {
    this.props.abierta = false;
    this.addDomainEvent(eventoEstacion('EstacionCerrada', this.id.value));
  }
}

const UUID_VALIDO = '3b241101-e2bb-4255-8caf-4136c566a962';

describe('AggregateRoot', () => {
  it('es una entidad', () => {
    const estacion = EstacionPrueba.create();

    expect(estacion).toBeInstanceOf(Entity);
  });

  it('no tiene eventos si no ha pasado nada', () => {
    const estacion = EstacionPrueba.reconstruir(
      UniqueEntityID.create(UUID_VALIDO),
    );

    expect(estacion.pullDomainEvents()).toEqual([]);
  });

  it('devuelve el evento que registra al crearse', () => {
    const estacion = EstacionPrueba.create();

    const events = estacion.pullDomainEvents();

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      tipo: 'EstacionCreada',
      estacionId: estacion.id.value,
    });
  });

  it('devuelve los eventos en el orden en que ocurrieron', () => {
    const estacion = EstacionPrueba.create();
    estacion.cerrar();

    const events = estacion.pullDomainEvents();

    expect(events.map((event) => (event as EventoEstacionPrueba).tipo)).toEqual(
      ['EstacionCreada', 'EstacionCerrada'],
    );
  });

  it('vacía los eventos al sacarlos, para no publicarlos dos veces', () => {
    const estacion = EstacionPrueba.create();
    estacion.pullDomainEvents();

    const segundaVez = estacion.pullDomainEvents();

    expect(segundaVez).toEqual([]);
  });

  it('solo devuelve los eventos nuevos tras haber sacado los anteriores', () => {
    const estacion = EstacionPrueba.create();
    estacion.pullDomainEvents();

    estacion.cerrar();
    const events = estacion.pullDomainEvents();

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ tipo: 'EstacionCerrada' });
  });

  it('registra el instante en que ocurre cada evento', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-14T10:00:00Z'));
    const estacion = EstacionPrueba.create();

    const [event] = estacion.pullDomainEvents();

    expect(event.occurredOn).toEqual(new Date('2026-12-14T10:00:00Z'));
    jest.useRealTimers();
  });
});
