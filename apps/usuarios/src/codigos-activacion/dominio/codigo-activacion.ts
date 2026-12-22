import {
  AggregateRoot,
  Either,
  left,
  right,
  UniqueEntityID,
} from '@app/shared';
import { Codigo } from './codigo';
import { CodigoActivacionCaducadoError } from './errores/codigo-activacion-caducado.error';
import { CodigoActivacionYaUsadoError } from './errores/codigo-activacion-ya-usado.error';
import { EstadoCodigoActivacion } from './estado-codigo-activacion';

/** Días que vale un código desde que se genera. */
export const DIAS_VIGENCIA_CODIGO = 7;

const MS_POR_DIA = 24 * 60 * 60 * 1000;

export interface CodigoActivacionProps {
  codigo: Codigo;
  /** Gestor que lo generó: el usuario que lo use quedará en su organización. */
  gestorId: string;
  emitidoEn: Date;
  caducaEn: Date;
  /** Cuándo se usó, o `null` si aún no se ha usado. */
  usadoEn: Date | null;
}

export interface NuevoCodigoActivacion {
  codigo: Codigo;
  gestorId: string;
  ahora: Date;
}

/**
 * Código de activación que un gestor entrega a un usuario que ha validado
 * fuera de la aplicación, para que complete su alta (E3-22 y E3-24).
 *
 * El estado no se guarda como CADUCADO: se calcula con la fecha actual, para
 * que un código caduque a su hora sin que haga falta un proceso que lo
 * actualice.
 */
export class CodigoActivacion extends AggregateRoot<CodigoActivacionProps> {
  private constructor(props: CodigoActivacionProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /** Genera un código nuevo que vale `DIAS_VIGENCIA_CODIGO` días. */
  static create({
    codigo,
    gestorId,
    ahora,
  }: NuevoCodigoActivacion): CodigoActivacion {
    return new CodigoActivacion({
      codigo,
      gestorId,
      emitidoEn: ahora,
      caducaEn: new Date(ahora.getTime() + DIAS_VIGENCIA_CODIGO * MS_POR_DIA),
      usadoEn: null,
    });
  }

  /** Reconstruye un código guardado, con el identificador que ya tenía. */
  static reconstruir(
    props: CodigoActivacionProps,
    id: UniqueEntityID,
  ): CodigoActivacion {
    return new CodigoActivacion(props, id);
  }

  get codigo(): Codigo {
    return this.props.codigo;
  }

  get gestorId(): string {
    return this.props.gestorId;
  }

  get emitidoEn(): Date {
    return this.props.emitidoEn;
  }

  get caducaEn(): Date {
    return this.props.caducaEn;
  }

  get usadoEn(): Date | null {
    return this.props.usadoEn;
  }

  /** Estado del código en el instante `ahora`. */
  estado(ahora: Date): EstadoCodigoActivacion {
    if (this.props.usadoEn !== null) {
      return EstadoCodigoActivacion.USADO;
    }
    if (ahora.getTime() >= this.props.caducaEn.getTime()) {
      return EstadoCodigoActivacion.CADUCADO;
    }
    return EstadoCodigoActivacion.EMITIDO;
  }

  /** Si todavía se puede usar para dar de alta a un usuario. */
  estaVigente(ahora: Date): boolean {
    return this.estado(ahora) === EstadoCodigoActivacion.EMITIDO;
  }

  /**
   * Comprueba que el código se puede usar en `ahora`, sin marcarlo. Sirve para
   * rechazar un código no válido antes de mirar nada más, como el email.
   */
  comprobarUso(
    ahora: Date,
  ): Either<
    CodigoActivacionYaUsadoError | CodigoActivacionCaducadoError,
    void
  > {
    const estado = this.estado(ahora);
    if (estado === EstadoCodigoActivacion.USADO) {
      return left(CodigoActivacionYaUsadoError.create());
    }
    if (estado === EstadoCodigoActivacion.CADUCADO) {
      return left(CodigoActivacionCaducadoError.create());
    }
    return right(undefined);
  }

  /**
   * Marca el código como usado. Lo llamará el alta del usuario (E3-24); un
   * código solo se puede usar una vez y antes de que caduque.
   */
  usar(
    ahora: Date,
  ): Either<
    CodigoActivacionYaUsadoError | CodigoActivacionCaducadoError,
    void
  > {
    const comprobacion = this.comprobarUso(ahora);
    if (comprobacion.isLeft()) {
      return comprobacion;
    }
    this.props.usadoEn = ahora;
    return right(undefined);
  }
}
