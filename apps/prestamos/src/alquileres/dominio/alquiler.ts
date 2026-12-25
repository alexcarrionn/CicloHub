import {
  AggregateRoot,
  Either,
  left,
  right,
  UniqueEntityID,
} from '@app/shared';
import { BicicletaAlquiladaEvent } from './eventos/bicicleta-alquilada.event';
import { DatosAlquilerNoValidosError } from './errores/datos-alquiler-no-validos.error';

export interface AlquilerProps {
  bicicletaId: string;
  usuarioId: string;
  gestorId: string;
  inicio: Date;
  fin: Date | null;
}

export type DatosInicioAlquiler = Pick<
  AlquilerProps,
  'bicicletaId' | 'usuarioId' | 'gestorId' | 'inicio'
>;

/** Alquiler de una bicicleta, identificado por su raíz de agregado. */
export class Alquiler extends AggregateRoot<AlquilerProps> {
  private constructor(props: AlquilerProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /**
   * Inicia un alquiler y registra su evento de dominio. La hora se recibe del
   * reloj de aplicación para que la regla sea determinista en las pruebas.
   */
  static iniciar(
    datos: DatosInicioAlquiler,
  ): Either<DatosAlquilerNoValidosError, Alquiler> {
    if (
      datos.bicicletaId.trim() === '' ||
      datos.usuarioId.trim() === '' ||
      datos.gestorId.trim() === '' ||
      Number.isNaN(datos.inicio.getTime())
    ) {
      return left(DatosAlquilerNoValidosError.create());
    }

    const id = UniqueEntityID.create();
    const inicio = new Date(datos.inicio.getTime());
    const alquiler = new Alquiler(
      {
        bicicletaId: datos.bicicletaId,
        usuarioId: datos.usuarioId,
        gestorId: datos.gestorId,
        inicio,
        fin: null,
      },
      id,
    );
    alquiler.addDomainEvent(
      new BicicletaAlquiladaEvent(
        id.value,
        datos.bicicletaId,
        datos.usuarioId,
        datos.gestorId,
        new Date(inicio.getTime()),
      ),
    );
    return right(alquiler);
  }

  /** Reconstruye un alquiler persistido sin volver a generar su evento. */
  static reconstruir(props: AlquilerProps, id: UniqueEntityID): Alquiler {
    return new Alquiler(
      {
        ...props,
        inicio: new Date(props.inicio.getTime()),
        fin: props.fin === null ? null : new Date(props.fin.getTime()),
      },
      id,
    );
  }

  get bicicletaId(): string {
    return this.props.bicicletaId;
  }

  get usuarioId(): string {
    return this.props.usuarioId;
  }

  get gestorId(): string {
    return this.props.gestorId;
  }

  get inicio(): Date {
    return new Date(this.props.inicio.getTime());
  }

  get fin(): Date | null {
    return this.props.fin === null ? null : new Date(this.props.fin.getTime());
  }

  /** Duración real en milisegundos; un alquiler en curso aún no se contabiliza. */
  get duracionMilisegundos(): number | null {
    if (this.props.fin === null) {
      return null;
    }
    return Math.max(0, this.props.fin.getTime() - this.props.inicio.getTime());
  }
}
