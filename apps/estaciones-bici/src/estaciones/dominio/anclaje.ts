import { Either, Entity, left, right, UniqueEntityID } from '@app/shared';
import { AnclajeOcupadoError } from './errores/anclaje-ocupado.error';
import { EstadoAnclaje } from './estado-anclaje';
import { AnclajeNoDisponibleError } from './errores/anclaje-no-disponible.error';

export interface AnclajeProps {
  /** Posición del anclaje en su estación, de 1 a la capacidad. */
  numero: number;
  estado: EstadoAnclaje;
  /**
   * Bici anclada, o `null` si está libre. De momento siempre es `null`: la
   * ocupa el alta de bicicleta (E3-21).
   */
  bicicletaId: string | null;
}

/**
 * Punto de anclaje de una estación (E3-110). Es una entidad dentro del
 * agregado `Estacion`: no tiene repositorio propio y se guarda con ella.
 *
 * Tiene un id (UUID) para la base de datos, pero desde fuera se reconoce por
 * su número, que es el que se ve en la calle y es único en su estación.
 */
export class Anclaje extends Entity<AnclajeProps> {
  private constructor(props: AnclajeProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /** Anclaje nuevo: OPERATIVO y libre. Lo crea la estación al darse de alta. */
  static nuevo(numero: number): Anclaje {
    return new Anclaje({
      numero,
      estado: EstadoAnclaje.OPERATIVO,
      bicicletaId: null,
    });
  }

  /** Reconstruye un anclaje guardado, con el id que ya tenía. */
  static reconstruir(props: AnclajeProps, id: UniqueEntityID): Anclaje {
    return new Anclaje({ ...props }, id);
  }

  get numero(): number {
    return this.props.numero;
  }

  get estado(): EstadoAnclaje {
    return this.props.estado;
  }

  get bicicletaId(): string | null {
    return this.props.bicicletaId;
  }

  /** Si no tiene ninguna bici anclada. */
  estaLibre(): boolean {
    return this.props.bicicletaId === null;
  }

  /**
   * Cambia el estado. Con una bici anclada no se puede marcar como AVERIADO:
   * primero hay que retirarla.
   */
  cambiarEstado(estado: EstadoAnclaje): Either<AnclajeOcupadoError, void> {
    if (estado === EstadoAnclaje.AVERIADO && !this.estaLibre()) {
      return left(AnclajeOcupadoError.create());
    }
    this.props.estado = estado;
    return right(undefined);
  }

  /** Metodo que dice si un anclaje esta disponible o no */
  estaDisponible(): boolean {
    return this.props.estado === EstadoAnclaje.OPERATIVO && this.estaLibre();
  }

  /** Metodo que sirve para ocupar un anclaje con una bicicleta */
  ocupar(bicicletaId: string): Either<AnclajeNoDisponibleError, void> {
    if (!this.estaDisponible()) {
      return left(AnclajeNoDisponibleError.create());
    }
    this.props.bicicletaId = bicicletaId;
    return right(undefined);
  }

  /** Deja el anclaje libre, por ejemplo cuando se recoge su bici (E3-132). */
  liberar(): void {
    this.props.bicicletaId = null;
  }
}
