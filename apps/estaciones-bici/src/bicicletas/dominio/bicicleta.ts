import {
  AggregateRoot,
  Either,
  left,
  right,
  UniqueEntityID,
} from '@app/shared';
import { BicicletaNoDisponibleError } from './errores/bicicleta-no-disponible.error';
import { BicicletaNoAlquilableError } from './errores/bicicleta-no-alquilable.error';
import { BicicletaNoAlquiladaError } from './errores/bicicleta-no-alquilada.error';
import { BicicletaNoEnTransitoError } from './errores/bicicleta-no-en-transito.error';
import { GestorNecesarioError } from './errores/gestor-necesario.error';
import { LimiteBicicletasError } from './errores/limite-bicicletas.error';
import { ModeloNoValidoError } from './errores/modelo-no-valido.error';
import { EstadoBici } from './estado-bici';
import { BicicletaDadaDeAltaEvent } from './eventos/bicicleta-dada-de-alta.event';
import { EstadoBicicletaCambiadoEvent } from './eventos/estado-bicicleta-cambiado.event';
import { MotivoBajaNoValidoError } from './errores/motivo-baja-no-valido.error';
import { BicicletaEnUsoError } from './errores/bicicleta-en-uso.error';
import { BicicletaDadaDeBajaError } from './errores/bicicleta-dada-de-baja.error';
import { BicicletaDadaDeBajaEvent } from './eventos/bicicleta-dada-de-baja.event';
import { BicicletaYaDisponibleError } from './errores/bicicleta-ya-disponible.error';

const PREFIJO_CODIGO = 'BICI-';
const LONGITUD_CODIGO = 12;
const LONGITUD_MAXIMA_MOTIVO_BAJA = 500;

export interface BiciProps {
  /** Codigo unico de la bicicleta */
  codigoBicicleta: string;
  /** Gestor al que pertenece la bicicleta */
  gestorId: string;
  /** Modelo de la bicicleta */
  modelo: string;
  /** Estado de la bicleta */
  estado: EstadoBici;
  /** fecha del alta de la bicicleta */
  fechaAlta: Date;
  /** fecha de baja de la bicicleta, o `null` si no se ha dado de baja */
  fechaBaja: Date | null;
  /** Motivo por el que se ha dado de baja a la bicicleta, o `null` */
  motivoBaja: string | null;
}

/** Lo que hace falta para dar de alta una bicicleta, la fecha de baja, el motivo
 * y el codigo no hacen falta
 */
export type DatosAltaBici = Pick<BiciProps, 'gestorId' | 'modelo'>;

/** Bicicleta que da de alta un gestor. Cada gestor solo puede dar de alta a 100 bicicletas o ilimitadas que
 * son las que permiten los planes
 */
export class Bicicleta extends AggregateRoot<BiciProps> {
  private constructor(props: BiciProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /** Para reconstruir una bicicleta guardada se le pasa su `id`. */
  static create(
    props: BiciProps,
    id?: UniqueEntityID,
  ): Either<GestorNecesarioError | ModeloNoValidoError, Bicicleta> {
    const modelo = props.modelo.trim();

    if (props.gestorId.trim() === '') {
      return left(GestorNecesarioError.create());
    }
    if (modelo === '') {
      return left(ModeloNoValidoError.create());
    }

    return right(new Bicicleta({ ...props, modelo }, id));
  }

  /** Bicicleta nueva: siempre empieza en DISPONIBLE y se le asigna un codigo de asginacion
   * que es unico en cada bicicleta. El usuario tiene que poner el modelo y ya ya que el
   * fecha del alta ya se le asigna automaticamente cuando se pone.
   *
   * `maxBicicletas` son las que permite el plan del gestor (100 en el Básico),
   * o `null` si no tiene límite. `bicicletasDelGestor` son las que ya tiene:
   * las dadas de baja no cuentan.
   */
  static darDeAlta(
    datos: DatosAltaBici,
    maxBicicletas: number | null,
    bicicletasDelGestor: Bicicleta[],
  ): Either<
    GestorNecesarioError | ModeloNoValidoError | LimiteBicicletasError,
    Bicicleta
  > {
    const enServicio = bicicletasDelGestor.filter(
      (bicicleta) => bicicleta.estado !== EstadoBici.BAJA,
    ).length;
    if (maxBicicletas !== null && enServicio >= maxBicicletas) {
      return left(LimiteBicicletasError.create());
    }

    const id = UniqueEntityID.create();
    const fechaAlta = new Date();
    const resultado = Bicicleta.create(
      {
        gestorId: datos.gestorId,
        modelo: datos.modelo,
        codigoBicicleta: Bicicleta.generarCodigo(id),
        estado: EstadoBici.DISPONIBLE,
        fechaAlta,
        fechaBaja: null,
        motivoBaja: null,
      },
      id,
    );
    if (resultado.isRight()) {
      resultado.value.addDomainEvent(
        new BicicletaDadaDeAltaEvent(id.value, datos.gestorId, fechaAlta),
      );
    }
    return resultado;
  }

  get codigoBicicleta(): string {
    return this.props.codigoBicicleta;
  }

  get gestorId(): string {
    return this.props.gestorId;
  }

  get modelo(): string {
    return this.props.modelo;
  }

  get estado(): EstadoBici {
    return this.props.estado;
  }

  get fechaAlta(): Date {
    return this.props.fechaAlta;
  }

  get fechaBaja(): Date | null {
    return this.props.fechaBaja;
  }

  get motivoBaja(): string | null {
    return this.props.motivoBaja;
  }

  /** Si se puede alquilar o recoger (E3-132). */
  estaDisponible(): boolean {
    return this.props.estado === EstadoBici.DISPONIBLE;
  }

  /** Una bicicleta DISPONIBLE pasa a ALQUILADA y registra el cambio. */
  alquilar(ocurridoEn: Date): Either<BicicletaNoAlquilableError, void> {
    if (!this.estaDisponible()) {
      return left(BicicletaNoAlquilableError.create());
    }
    this.cambiarEstado(EstadoBici.ALQUILADA, ocurridoEn);
    return right(undefined);
  }

  /** Si está en camino entre dos estaciones (E3-132). */
  estaEnTransito(): boolean {
    return this.props.estado === EstadoBici.EN_TRANSITO;
  }

  /**
   * La recoge un transportista para llevarla a otra estación (E3-132). Solo
   * una bici DISPONIBLE: pasa a EN_TRANSITO y deja de poder alquilarse.
   */
  recoger(ahora: Date): Either<BicicletaNoDisponibleError, void> {
    if (!this.estaDisponible()) {
      return left(BicicletaNoDisponibleError.create());
    }
    this.cambiarEstado(EstadoBici.EN_TRANSITO, ahora);
    return right(undefined);
  }

  /** La deja en la estación de destino: de EN_TRANSITO vuelve a DISPONIBLE. */
  entregar(ahora: Date): Either<BicicletaNoEnTransitoError, void> {
    if (!this.estaEnTransito()) {
      return left(BicicletaNoEnTransitoError.create());
    }
    this.cambiarEstado(EstadoBici.DISPONIBLE, ahora);
    return right(undefined);
  }

  /** Si esta retirada por averia, a la espera de reparacion o baja */
  estaNoDisponible(): boolean {
    return this.props.estado === EstadoBici.NO_DISPONIBLE;
  }

  /** Metodo privado que devuelve un error si la bicicleta esta alquilada o en transito, si esta en baja y correcto en el resto */
  private comprobarModificable(): Either<
    BicicletaEnUsoError | BicicletaDadaDeBajaError,
    void
  > {
    if (
      this.props.estado === EstadoBici.ALQUILADA ||
      this.props.estado === EstadoBici.EN_TRANSITO
    ) {
      return left(BicicletaEnUsoError.create());
    }
    if (this.props.estado === EstadoBici.BAJA) {
      return left(BicicletaDadaDeBajaError.create());
    }

    return right(undefined);
  }

  /** El gestor la vuelve a poner DISPONIBLE cuando está reparada (E3-111). */
  marcarReparada(
    ahora: Date,
  ): Either<
    BicicletaEnUsoError | BicicletaDadaDeBajaError | BicicletaYaDisponibleError,
    void
  > {
    const comprobacion = this.comprobarModificable();
    if (comprobacion.isLeft()) {
      return left(comprobacion.value);
    }
    if (this.estaDisponible()) {
      return left(BicicletaYaDisponibleError.create());
    }
    this.cambiarEstado(EstadoBici.DISPONIBLE, ahora);
    return right(undefined);
  }

  /** La retira el gestor. No se puede si alguien la está usando. */
  darDeBaja(
    motivo: string,
    ahora: Date,
  ): Either<
    MotivoBajaNoValidoError | BicicletaEnUsoError | BicicletaDadaDeBajaError,
    void
  > {
    // Ponemos el motivo limpio para que se pueda comprobar de forma correcta
    const motivoLimpio = motivo.trim();
    if (
      motivoLimpio === '' ||
      // Comprobamos que sea de la longitud maxima
      motivoLimpio.length > LONGITUD_MAXIMA_MOTIVO_BAJA
    ) {
      return left(MotivoBajaNoValidoError.create());
    }
    // Comprobamos que se pueda modificar
    const comprobacion = this.comprobarModificable();
    if (comprobacion.isLeft()) {
      return left(comprobacion.value);
    }
    // Damos de baja a la bicicleta
    this.props.fechaBaja = ahora;
    this.props.motivoBaja = motivoLimpio;
    this.cambiarEstado(EstadoBici.BAJA, ahora);
    this.addDomainEvent(
      new BicicletaDadaDeBajaEvent(this.id.value, this.props.gestorId, ahora),
    );
    return right(undefined);
  }

  /** Si la tiene un usuario en un alquiler en curso (E3-72). */
  estaAlquilada(): boolean {
    return this.props.estado === EstadoBici.ALQUILADA;
  }

  /**
   * El usuario la devuelve en una estación (E3-72). Vuelve a DISPONIBLE, o a
   * NO_DISPONIBLE si ha reportado una avería: así no se puede volver a alquilar.
   */
  devolver(
    ahora: Date,
    averiada: boolean,
  ): Either<BicicletaNoAlquiladaError, void> {
    if (!this.estaAlquilada()) {
      return left(BicicletaNoAlquiladaError.create());
    }
    this.cambiarEstado(
      averiada ? EstadoBici.NO_DISPONIBLE : EstadoBici.DISPONIBLE,
      ahora,
    );
    return right(undefined);
  }

  /**
   * Deshace una devolución que prestamos no pudo cerrar (`LiberarAnclaje`): la
   * bici vuelve a ALQUILADA, porque el alquiler sigue abierto.
   */
  deshacerDevolucion(ahora: Date): void {
    if (this.props.estado !== EstadoBici.ALQUILADA) {
      this.cambiarEstado(EstadoBici.ALQUILADA, ahora);
    }
  }

  private cambiarEstado(estado: EstadoBici, ahora: Date): void {
    const anterior = this.props.estado;
    this.props.estado = estado;
    this.addDomainEvent(
      new EstadoBicicletaCambiadoEvent(
        this.id.value,
        this.props.gestorId,
        anterior,
        estado,
        ahora,
      ),
    );
  }

  /** Sale del id, que ya es único. Es más corto para poder leerlo en la bici. */
  private static generarCodigo(id: UniqueEntityID): string {
    const caracteres = id.value.replaceAll('-', '').slice(0, LONGITUD_CODIGO);
    return `${PREFIJO_CODIGO}${caracteres.toUpperCase()}`;
  }
}
