import {
  AggregateRoot,
  Either,
  left,
  right,
  UniqueEntityID,
} from '@app/shared';
import { Anclaje } from './anclaje';
import { Capacidad } from './capacidad';
import { AnclajeNoEncontradoError } from './errores/anclaje-no-encontrado.error';
import { AnclajeOcupadoError } from './errores/anclaje-ocupado.error';
import { EstacionDuplicadaError } from './errores/estacion-duplicada.error';
import { GestorNecesarioError } from './errores/gestor-necesario.error';
import { LimiteEstacionesError } from './errores/limite-estaciones.error';
import { Ubicacion } from './ubicacion';
import { EstadoAnclaje } from './estado-anclaje';
import { EstadoEstacion } from './estado-estacion';
import { AnclajeNoDisponibleError } from './errores/anclaje-no-disponible.error';
import { BicicletaNoAncladaError } from './errores/bicicleta-no-anclada.error';
import { EstacionDadaDeBajaError } from './errores/estacion-dada-de-baja.error';
import { EstacionNoVaciaError } from './errores/estacion-no-vacia.error';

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
  /** Puntos de anclaje, ordenados por número (E3-110) */
  anclajes: Anclaje[];
}

/**
 * Lo que hace falta para dar de alta una estación. El estado y los anclajes no
 * los decide quien llama.
 */
export type DatosAltaEstacion = Omit<EstacionProps, 'estado' | 'anclajes'>;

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
   * la capacidad ya llegan validadas por sus propios `create`. Recibe los
   * anclajes que ya tenía y no crea otros.
   */
  static create(
    props: EstacionProps,
    id?: UniqueEntityID,
  ): Either<GestorNecesarioError, Estacion> {
    if (props.gestorId.trim() === '') {
      return left(GestorNecesarioError.create());
    }

    return right(new Estacion({ ...props, anclajes: [...props.anclajes] }, id));
  }

  /**
   * Estación nueva: siempre empieza `ACTIVA`, no lo decide quien llama, y con
   * tantos anclajes OPERATIVO como su capacidad, numerados desde 1.
   *
   * `estacionesDelGestor` son las que ya tiene ese gestor. Las de otros
   * gestores no cuentan: pueden estar en el mismo sitio.
   *
   * `maxEstaciones` son las que permite su plan, o `null` si no tiene límite.
   * Las dadas de baja no cuentan.
   */
  static darDeAlta(
    datos: DatosAltaEstacion,
    estacionesDelGestor: Estacion[],
    maxEstaciones: number | null = null,
  ): Either<
    GestorNecesarioError | EstacionDuplicadaError | LimiteEstacionesError,
    Estacion
  > {
    const activas = estacionesDelGestor.filter(
      (estacion) => estacion.estado !== EstadoEstacion.BAJA,
    ).length;
    if (maxEstaciones !== null && activas >= maxEstaciones) {
      return left(LimiteEstacionesError.create());
    }
    if (Estacion.hayOtraCerca(datos.ubicacion, estacionesDelGestor)) {
      return left(EstacionDuplicadaError.create());
    }

    const anclajes = Array.from({ length: datos.capacidad.valor }, (_, i) =>
      Anclaje.nuevo(i + 1),
    );
    return Estacion.create({
      ...datos,
      estado: EstadoEstacion.ACTIVA,
      anclajes,
    });
  }

  /**
   * Si alguna de esas estaciones está a menos de la distancia mínima. Las que
   * están dadas de baja no cuentan: ya no ocupan el sitio.
   */
  private static hayOtraCerca(
    ubicacion: Ubicacion,
    estaciones: Estacion[],
  ): boolean {
    return estaciones.some(
      (estacion) =>
        estacion.estado !== EstadoEstacion.BAJA &&
        estacion.ubicacion.distanciaEnMetros(ubicacion) <
          DISTANCIA_MINIMA_METROS,
    );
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

  /** Copia de los anclajes, para que no se cambien sin pasar por la estación. */
  get anclajes(): Anclaje[] {
    return [...this.props.anclajes];
  }

  /** Si no tiene ninguna bici anclada. */
  estaVacia(): boolean {
    return this.props.anclajes.every((anclaje) => anclaje.estaLibre());
  }

  /** Si no le queda ningún anclaje operativo y libre. */
  estaLlena(): boolean {
    return !this.props.anclajes.some((anclaje) => anclaje.estaDisponible());
  }

  /**
   * Cambia la ubicación de la estación (E3-109). Si se mueve, no puede quedar
   * a menos de la distancia mínima de otra estación del gestor.
   *
   * `estacionesDelGestor` son las que ya tiene el gestor: si entre ellas está
   * esta misma, no cuenta.
   */
  editarUbicacion(
    ubicacion: Ubicacion,
    estacionesDelGestor: Estacion[],
  ): Either<EstacionDadaDeBajaError | EstacionDuplicadaError, void> {
    if (this.props.estado === EstadoEstacion.BAJA) {
      return left(EstacionDadaDeBajaError.create());
    }
    const otras = estacionesDelGestor.filter(
      (estacion) => !estacion.equals(this),
    );
    if (Estacion.hayOtraCerca(ubicacion, otras)) {
      return left(EstacionDuplicadaError.create());
    }
    this.props.ubicacion = ubicacion;
    return right(undefined);
  }

  /**
   * Da de baja la estación (E3-109). Solo si está vacía: una bici anclada en
   * una estación dada de baja no se podría recoger ni alquilar.
   */
  darDeBaja(): Either<EstacionDadaDeBajaError | EstacionNoVaciaError, void> {
    if (this.props.estado === EstadoEstacion.BAJA) {
      return left(EstacionDadaDeBajaError.create());
    }
    if (!this.estaVacia()) {
      return left(EstacionNoVaciaError.create());
    }
    this.props.estado = EstadoEstacion.BAJA;
    return right(undefined);
  }

  /** Anclajes que no están averiados, tengan bici o no. */
  get capacidadUtil(): number {
    return this.props.anclajes.filter(
      (anclaje) => anclaje.estado === EstadoAnclaje.OPERATIVO,
    ).length;
  }

  /**
   * Marca el anclaje con ese número como OPERATIVO o AVERIADO. Los demás
   * anclajes no cambian.
   */
  cambiarEstadoAnclaje(
    numero: number,
    estado: EstadoAnclaje,
  ): Either<AnclajeNoEncontradoError | AnclajeOcupadoError, Anclaje> {
    const anclaje = this.props.anclajes.find((a) => a.numero === numero);
    if (anclaje === undefined) {
      return left(AnclajeNoEncontradoError.create());
    }

    const resultado = anclaje.cambiarEstado(estado);
    if (resultado.isLeft()) {
      return left(resultado.value);
    }
    return right(anclaje);
  }

  /**
   * Metodo en el que la bici ocupa el primer anclaje operativo y libre y devule un error en caso de que no haya ninguno.
   * En una estación dada de baja no se ancla ninguna bici (E3-109).
   */
  anclarBicicleta(
    bicicletaId: string,
  ): Either<AnclajeNoDisponibleError | EstacionDadaDeBajaError, Anclaje> {
    if (this.props.estado === EstadoEstacion.BAJA) {
      return left(EstacionDadaDeBajaError.create());
    }
    const anclaje = this.props.anclajes.find((a) => a.estaDisponible());
    if (anclaje === undefined) {
      return left(AnclajeNoDisponibleError.create());
    }

    // Si hay uno operativo y libre lo ocupa y lo devuelve
    const resultado = anclaje.ocupar(bicicletaId);
    // Mutante equivalente (E3-202): `estaDisponible()` ya garantiza que
    // `ocupar` no falla, así que ninguna prueba puede llegar a esta rama.
    // Stryker disable next-line ConditionalExpression,BlockStatement: rama inalcanzable, ver comentario
    if (resultado.isLeft()) {
      return left(resultado.value);
    }
    return right(anclaje);
  }

  /**
   * Libera el anclaje en el que está la bici, cuando la recogen para llevarla a
   * otra estación (E3-132). Devuelve el anclaje que queda libre.
   */
  liberarBicicleta(
    bicicletaId: string,
  ): Either<BicicletaNoAncladaError, Anclaje> {
    const anclaje = this.props.anclajes.find(
      (a) => a.bicicletaId === bicicletaId,
    );
    if (anclaje === undefined) {
      return left(BicicletaNoAncladaError.create());
    }
    anclaje.liberar();
    return right(anclaje);
  }
}
