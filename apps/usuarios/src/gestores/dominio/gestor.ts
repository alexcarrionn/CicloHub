import {
  AggregateRoot,
  UniqueEntityID,
  Either,
  left,
  right,
} from '@app/shared';
import { GestorAutorizadoEvent } from './eventos/gestor-autorizado.event';
import { LimitesGestorCambiadosEvent } from './eventos/limites-gestor-cambiados.event';
import { Plan } from './plan';
import { LimitesUso } from './limites-uso';
import { LimitesUsoNoValidosError } from './errores/limites-uso-no-validos.error';

export interface GestorProps {
  /** Empresa o municipio que contrata el servicio. */
  organizacion: string;
  plan: Plan;
  limitesUso: LimitesUso;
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
  static darDeAlta(
    props: Omit<GestorProps, 'limitesUso'>,
    ahora: Date,
  ): Gestor {
    const gestor = new Gestor({
      ...props,
      limitesUso: LimitesUso.sinLimite(),
    });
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

  get limitesUso(): LimitesUso {
    return this.props.limitesUso;
  }

  public cambiarLimitesUso(
    cambios: {
      limiteDiarioMinutos?: number | null;
      limiteSemanalMinutos?: number | null;
    },
    ahora: Date,
  ): Either<LimitesUsoNoValidosError, void> {
    const nuevoDiario =
      cambios.limiteDiarioMinutos !== undefined
        ? cambios.limiteDiarioMinutos
        : this.props.limitesUso.limiteDiarioMinutos;

    const nuevoSemanal =
      cambios.limiteSemanalMinutos !== undefined
        ? cambios.limiteSemanalMinutos
        : this.props.limitesUso.limiteSemanalMinutos;

    const nuevosLimitesOrError = LimitesUso.create({
      limiteDiarioMinutos: nuevoDiario,
      limiteSemanalMinutos: nuevoSemanal,
    });

    if (nuevosLimitesOrError.isLeft()) {
      return left(nuevosLimitesOrError.value);
    }

    const nuevosLimites = nuevosLimitesOrError.value;

    if (nuevosLimites.equals(this.props.limitesUso)) {
      return right(undefined);
    }

    const limiteDiarioAntiguo = this.props.limitesUso.limiteDiarioMinutos;
    const limiteSemanalAntiguo = this.props.limitesUso.limiteSemanalMinutos;

    this.props.limitesUso = nuevosLimites;

    this.addDomainEvent(
      new LimitesGestorCambiadosEvent(
        this.id.toString(),
        limiteDiarioAntiguo,
        nuevosLimites.limiteDiarioMinutos,
        limiteSemanalAntiguo,
        nuevosLimites.limiteSemanalMinutos,
        ahora,
      ),
    );

    return right(undefined);
  }
}
