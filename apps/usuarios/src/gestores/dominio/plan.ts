import { Either, left, right, ValueObject } from '@app/shared';
import { PlanNoValidoError } from './errores/plan-no-valido.error';

/** Planes de suscripción que puede pedir un gestor. */
export enum NombrePlan {
  BASICO = 'BASICO',
  PREMIUM = 'PREMIUM',
}

/** Máximos de un gestor. `null` quiere decir sin límite. */
export interface LimitesPlan {
  maxEstaciones: number | null;
  maxBicicletas: number | null;
}

/** Máximo de estaciones del plan Básico, según el enunciado. */
export const MAX_ESTACIONES_BASICO = 10;

/** Máximo de bicicletas en total del plan Básico, según el enunciado. */
export const MAX_BICICLETAS_BASICO = 100;

/**
 * Máximos de cada plan, según el enunciado. Nadie los cambia: el admin solo
 * autoriza o rechaza la solicitud (E3-85).
 */
const LIMITES_POR_DEFECTO: Record<NombrePlan, LimitesPlan> = {
  [NombrePlan.BASICO]: {
    maxEstaciones: MAX_ESTACIONES_BASICO,
    maxBicicletas: MAX_BICICLETAS_BASICO,
  },
  [NombrePlan.PREMIUM]: { maxEstaciones: null, maxBicicletas: null },
};

interface PlanProps {
  nombre: NombrePlan;
}

/** Plan de suscripción de un gestor. */
export class Plan extends ValueObject<PlanProps> {
  private constructor(props: PlanProps) {
    super(props);
  }

  static create(texto: string): Either<PlanNoValidoError, Plan> {
    // Se acepta en minúsculas o con espacios alrededor, pero sin tildes.
    const nombre = texto.trim().toUpperCase();
    if (!Plan.esNombrePlan(nombre)) {
      return left(PlanNoValidoError.create());
    }
    return right(new Plan({ nombre }));
  }

  get nombre(): NombrePlan {
    return this.props.nombre;
  }

  get limitesPorDefecto(): LimitesPlan {
    return { ...LIMITES_POR_DEFECTO[this.props.nombre] };
  }

  private static esNombrePlan(texto: string): texto is NombrePlan {
    return (Object.values(NombrePlan) as string[]).includes(texto);
  }
}
