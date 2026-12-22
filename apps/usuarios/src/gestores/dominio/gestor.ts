import { AggregateRoot, UniqueEntityID } from '@app/shared';
import { GestorAutorizadoEvent } from './eventos/gestor-autorizado.event';
import { Plan } from './plan';

export interface GestorProps {
  /** Empresa o municipio que contrata el servicio. */
  organizacion: string;
  plan: Plan;
}

/**
 * Organización que contrata CicloHub. Su id es el `gestorId` que llevan sus
 * usuarios, estaciones, bicis y alquileres. No es de ningún gestor: es el
 * propio gestor.
 */
export class Gestor extends AggregateRoot<GestorProps> {
  private constructor(props: GestorProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /**
   * Gestor nuevo, al autorizar su solicitud. Registra `GestorAutorizadoEvent`
   * con el plan. La organización ya viene validada de la solicitud.
   */
  static darDeAlta(props: GestorProps, ahora: Date): Gestor {
    const gestor = new Gestor({ ...props });
    gestor.addDomainEvent(
      new GestorAutorizadoEvent(gestor.id.toString(), props.plan.nombre, ahora),
    );
    return gestor;
  }

  /** Para reconstruir un gestor guardado. No registra eventos. */
  static create(props: GestorProps, id: UniqueEntityID): Gestor {
    return new Gestor({ ...props }, id);
  }

  get organizacion(): string {
    return this.props.organizacion;
  }

  get plan(): Plan {
    return this.props.plan;
  }
}
