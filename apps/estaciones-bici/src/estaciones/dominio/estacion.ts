import {
  AggregateRoot,
  Either,
  left,
  right,
  UniqueEntityID,
} from '@app/shared';
import { Capacidad } from './capacidad';
import { EstacionDuplicadaError } from './errores/estacion-duplicada.error';
import { GestorNecesarioError } from './errores/gestor-necesario.error';
import { Ubicacion } from './ubicacion';
import { EstadoEstacion } from './estado-estacion';

/** Dos estaciones de un gestor a menos de esta distancia son la misma. */
const DISTANCIA_MINIMA_METROS = 50;

export interface EstacionProps {
  /** Gestor al que pertenece la estación */
  gestorId: string;
  /** Estado en el que está */
  estado: EstadoEstacion;
  /** Ubicación de la estación */
  ubicacion: Ubicacion;
  /** Número de anclajes con los que se da de alta */
  capacidad: Capacidad;
}

/** Lo que hace falta para dar de alta una estación. */
export type DatosAltaEstacion = Omit<EstacionProps, 'estado'>;

/**
 * Estación de un gestor. Cada gestor solo puede tener las estaciones que
 * permita su plan.
 */
export class Estacion extends AggregateRoot<EstacionProps> {
  private constructor(props: EstacionProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /**
   * Para reconstruir una estación guardada se le pasa su `id`. La ubicación y
   * la capacidad ya llegan validadas por sus propios `create`.
   */
  static create(
    props: EstacionProps,
    id?: UniqueEntityID,
  ): Either<GestorNecesarioError, Estacion> {
    if (props.gestorId.trim() === '') {
      return left(GestorNecesarioError.create());
    }

    return right(new Estacion({ ...props }, id));
  }

  /**
   * Estación nueva: siempre empieza `ACTIVA`, no lo decide quien llama.
   *
   * `estacionesDelGestor` son las que ya tiene ese gestor. Las de otros
   * gestores no cuentan: pueden estar en el mismo sitio.
   */
  static darDeAlta(
    datos: DatosAltaEstacion,
    estacionesDelGestor: Estacion[],
  ): Either<GestorNecesarioError | EstacionDuplicadaError, Estacion> {
    const hayOtraCerca = estacionesDelGestor.some(
      (estacion) =>
        estacion.ubicacion.distanciaEnMetros(datos.ubicacion) <
        DISTANCIA_MINIMA_METROS,
    );
    if (hayOtraCerca) {
      return left(EstacionDuplicadaError.create());
    }

    return Estacion.create({ ...datos, estado: EstadoEstacion.ACTIVA });
  }

  get gestorId(): string {
    return this.props.gestorId;
  }

  get estado(): EstadoEstacion {
    return this.props.estado;
  }

  get ubicacion(): Ubicacion {
    return this.props.ubicacion;
  }

  get capacidad(): Capacidad {
    return this.props.capacidad;
  }
}
