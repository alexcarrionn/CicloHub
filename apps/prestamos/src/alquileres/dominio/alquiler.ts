import {
  AggregateRoot,
  Either,
  left,
  right,
  UniqueEntityID,
} from '@app/shared';
import { LONGITUD_MAXIMA_DESCRIPCION_AVERIA } from '@app/contratos';
import { AlquilerYaFinalizadoError } from './errores/alquiler-ya-finalizado.error';
import { DatosAlquilerNoValidosError } from './errores/datos-alquiler-no-validos.error';
import { DatosDevolucionNoValidosError } from './errores/datos-devolucion-no-validos.error';
import { AveriaReportadaEvent } from './eventos/averia-reportada.event';
import { BicicletaAlquiladaEvent } from './eventos/bicicleta-alquilada.event';
import { BicicletaDevueltaEvent } from './eventos/bicicleta-devuelta.event';

/**
 * Tiempo extra que se da al usuario cuando la estación en la que quiere
 * devolver la bici está llena (enunciado: 2 horas).
 */
export const MINUTOS_EXTRA_ESTACION_LLENA = 120;

export interface AlquilerProps {
  bicicletaId: string;
  usuarioId: string;
  gestorId: string;
  inicio: Date;
  fin: Date | null;
  /** Estación en la que se devolvió la bici; `null` mientras está en curso. */
  estacionFinId: string | null;
  /** Tiempo extra concedido por encontrar una estación llena (E3-72). */
  minutosExtra: number;
}

/** Datos de la devolución (E3-72). La hora la da el reloj de aplicación. */
export interface DatosDevolucion {
  fin: Date;
  estacionId: string;
  /** Solo si el usuario avisa de que la bici está averiada. */
  descripcionAveria?: string;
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
        estacionFinId: null,
        minutosExtra: 0,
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

  get estacionFinId(): string | null {
    return this.props.estacionFinId;
  }

  get minutosExtra(): number {
    return this.props.minutosExtra;
  }

  /** Si la bici aún no se ha devuelto. */
  estaActivo(): boolean {
    return this.props.fin === null;
  }

  /**
   * Cierra el alquiler en la estación indicada (E3-72) y registra
   * `BicicletaDevuelta`. Si el usuario avisa de una avería, registra además
   * `AveriaReportada` con su descripción.
   */
  devolver(
    datos: DatosDevolucion,
  ): Either<AlquilerYaFinalizadoError | DatosDevolucionNoValidosError, void> {
    const comprobacion = this.comprobarDevolucion(datos);
    if (comprobacion.isLeft()) {
      return comprobacion;
    }
    const { fin, estacionId } = datos;
    const descripcion = datos.descripcionAveria?.trim();
    this.props.fin = new Date(fin.getTime());
    this.props.estacionFinId = estacionId;
    const averiada = descripcion !== undefined;
    this.addDomainEvent(
      new BicicletaDevueltaEvent(
        this.id.value,
        this.props.bicicletaId,
        this.props.usuarioId,
        this.props.gestorId,
        estacionId,
        averiada,
        new Date(fin.getTime()),
      ),
    );
    if (averiada) {
      this.addDomainEvent(
        new AveriaReportadaEvent(
          this.id.value,
          this.props.bicicletaId,
          estacionId,
          this.props.usuarioId,
          this.props.gestorId,
          descripcion,
          new Date(fin.getTime()),
        ),
      );
    }
    return right(undefined);
  }

  /**
   * Comprueba, sin cambiar nada, que el alquiler se puede devolver con esos
   * datos. El servicio lo usa antes de pedir el anclaje a estaciones-bici.
   */
  comprobarDevolucion({
    fin,
    estacionId,
    descripcionAveria,
  }: DatosDevolucion): Either<
    AlquilerYaFinalizadoError | DatosDevolucionNoValidosError,
    void
  > {
    if (!this.estaActivo()) {
      return left(AlquilerYaFinalizadoError.create());
    }
    if (
      estacionId.trim() === '' ||
      Number.isNaN(fin.getTime()) ||
      fin.getTime() < this.props.inicio.getTime() ||
      !Alquiler.esDescripcionValida(descripcionAveria?.trim())
    ) {
      return left(DatosDevolucionNoValidosError.create());
    }
    return right(undefined);
  }

  /**
   * La estación estaba llena (E3-72): el alquiler sigue abierto y el usuario
   * tiene 2 horas extra. Se conceden una sola vez por alquiler, aunque lo
   * intente en varias estaciones llenas. Devuelve si se han concedido ahora.
   */
  concederTiempoExtraPorEstacionLlena(): Either<
    AlquilerYaFinalizadoError,
    boolean
  > {
    if (!this.estaActivo()) {
      return left(AlquilerYaFinalizadoError.create());
    }
    if (this.props.minutosExtra >= MINUTOS_EXTRA_ESTACION_LLENA) {
      return right(false);
    }
    this.props.minutosExtra = MINUTOS_EXTRA_ESTACION_LLENA;
    return right(true);
  }

  /** Sin avería (`undefined`) o de 1 a 500 caracteres sin contar los espacios de los extremos. */
  private static esDescripcionValida(descripcion: string | undefined): boolean {
    return (
      descripcion === undefined ||
      (descripcion.length > 0 &&
        descripcion.length <= LONGITUD_MAXIMA_DESCRIPCION_AVERIA)
    );
  }

  /** Duración real en milisegundos; un alquiler en curso aún no se contabiliza. */
  get duracionMilisegundos(): number | null {
    if (this.props.fin === null) {
      return null;
    }
    return Math.max(0, this.props.fin.getTime() - this.props.inicio.getTime());
  }
}
