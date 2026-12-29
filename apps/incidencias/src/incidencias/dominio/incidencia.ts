import {
  AggregateRoot,
  Either,
  left,
  right,
  UniqueEntityID,
} from '@app/shared';
import { DatoObligatorioError } from './errores/dato-obligatorio.error';
import { DescripcionNoValidaError } from './errores/descripcion-no-valida.error';
import { EstadoIncidencia } from './estado-incidencia';
import {
  EventoIncidencia,
  IncidenciaCreadaEvent,
} from './eventos/incidencia-creada.event';
import { TipoIncidencia } from './tipo-incidencia';

export interface IncidenciaProps {
  /** Gestor dueño de la bici y de la estación: la incidencia solo la ve él. */
  gestorId: string;
  tipo: TipoIncidencia;
  /** Bici averiada, la que llenó la estación o la que no cupo en ella. */
  bicicletaId: string;
  /** Estación en la que se devolvió la bici averiada, o la que está llena. */
  estacionId: string;
  /** Quien reportó la avería, o quien dejó o intentó dejar la bici en la estación. */
  usuarioId: string;
  descripcion: string;
  estado: EstadoIncidencia;
  creadaEn: Date;
}

/** Lo que llega de la avería para abrir la incidencia, sin validar. */
export type DatosAveria = Pick<
  IncidenciaProps,
  'gestorId' | 'bicicletaId' | 'estacionId' | 'usuarioId' | 'descripcion'
>;

/** Lo que llega de la estación llena: no trae descripción, porque es fija. */
export type DatosEstacionSinHueco = Omit<DatosAveria, 'descripcion'>;

/** Datos que no pueden venir vacíos, en el orden en que se comprueban. */
const OBLIGATORIOS = [
  'gestorId',
  'bicicletaId',
  'estacionId',
  'usuarioId',
] as const;

/**
 * Incidencia por una bici averiada o por una estación llena, con Event
 * Sourcing.
 *
 * En Java/JPA el estado sería la fila de la tabla. Aquí la fuente de verdad
 * es la lista de eventos del stream `incidencia-{id}`: para cargarla se
 * reproducen sus eventos en orden (`rehidratar`), y al cambiarla no se
 * sobrescribe nada, se añaden eventos nuevos (`cambiosPendientes`).
 */
export class Incidencia extends AggregateRoot<IncidenciaProps> {
  static readonly MAX_DESCRIPCION = 500;

  static readonly DESCRIPCION_ESTACION_LLENA = 'La estación está llena';

  /** Eventos que ya están guardados en el stream (0 si es nueva). */
  private versionGuardada = 0;

  /** Eventos producidos en esta operación que aún no se han guardado. */
  private cambios: EventoIncidencia[] = [];

  private constructor(props: IncidenciaProps, id: UniqueEntityID) {
    super(props, id);
  }

  /**
   * Abre una incidencia nueva, en estado ABIERTA, por una avería reportada al
   * devolver una bici. `ocurridoEn` es el momento de la avería: se usa como
   * fecha de creación para que reproducir el evento dé siempre lo mismo.
   */
  static abrirPorAveria(
    id: UniqueEntityID,
    datos: DatosAveria,
    ocurridoEn: Date,
  ): Either<DatoObligatorioError | DescripcionNoValidaError, Incidencia> {
    const campoVacio = Incidencia.campoVacio(datos);
    if (campoVacio !== undefined) {
      return left(DatoObligatorioError.create(campoVacio));
    }
    const descripcion = datos.descripcion.trim();
    if (descripcion === '' || descripcion.length > Incidencia.MAX_DESCRIPCION) {
      return left(DescripcionNoValidaError.create(Incidencia.MAX_DESCRIPCION));
    }

    return right(
      Incidencia.crear(id, TipoIncidencia.AVERIA, datos, ocurridoEn),
    );
  }

  /**
   * Abre una incidencia nueva, en estado ABIERTA, porque la estación se ha
   * quedado sin anclajes libres o porque un usuario no ha podido devolver su
   * bici en ella (E3-112). La descripción es fija: la pone el dominio.
   */
  static abrirPorEstacionLlena(
    id: UniqueEntityID,
    datos: DatosEstacionSinHueco,
    ocurridoEn: Date,
  ): Either<DatoObligatorioError, Incidencia> {
    const campoVacio = Incidencia.campoVacio(datos);
    if (campoVacio !== undefined) {
      return left(DatoObligatorioError.create(campoVacio));
    }

    return right(
      Incidencia.crear(
        id,
        TipoIncidencia.ESTACION_LLENA,
        { ...datos, descripcion: Incidencia.DESCRIPCION_ESTACION_LLENA },
        ocurridoEn,
      ),
    );
  }

  /**
   * Reconstruye una incidencia guardada reproduciendo su historial. No genera
   * cambios pendientes: los eventos ya están guardados.
   *
   * Un historial que no empieza por `IncidenciaCreada` es un dato corrupto,
   * no un error de negocio, así que se lanza una excepción.
   */
  static rehidratar(
    id: UniqueEntityID,
    historial: EventoIncidencia[],
  ): Incidencia {
    const [primero, ...resto] = historial;
    if (primero === undefined) {
      throw new Error(`La incidencia ${id.value} no tiene eventos`);
    }
    if (resto.length > 0) {
      // Este cuatrimestre solo existe IncidenciaCreada. Cuando haya más
      // eventos (asignada, resuelta…) se aplicarán aquí, en orden.
      throw new Error(
        `La incidencia ${id.value} tiene eventos que este servicio no sabe aplicar`,
      );
    }
    const incidencia = new Incidencia(Incidencia.propsDe(primero), id);
    incidencia.versionGuardada = historial.length;
    return incidencia;
  }

  private static propsDe(creada: IncidenciaCreadaEvent): IncidenciaProps {
    return {
      gestorId: creada.gestorId,
      bicicletaId: creada.bicicletaId,
      tipo: creada.tipo,
      estacionId: creada.estacionId,
      usuarioId: creada.usuarioId,
      descripcion: creada.descripcion,
      estado: EstadoIncidencia.ABIERTA,
      creadaEn: creada.occurredOn,
    };
  }

  /** Primer dato obligatorio que viene vacío, o `undefined` si están todos. */
  private static campoVacio(
    datos: DatosEstacionSinHueco,
  ): (typeof OBLIGATORIOS)[number] | undefined {
    return OBLIGATORIOS.find((campo) => datos[campo].trim() === '');
  }

  /**
   * Crea la incidencia con su `IncidenciaCreada` pendiente de guardar. No
   * valida nada: eso lo hace antes cada factoría.
   */
  private static crear(
    id: UniqueEntityID,
    tipo: TipoIncidencia,
    datos: DatosAveria,
    ocurridoEn: Date,
  ): Incidencia {
    const creada = new IncidenciaCreadaEvent(
      id.value,
      tipo,
      datos.gestorId.trim(),
      datos.bicicletaId.trim(),
      datos.estacionId.trim(),
      datos.usuarioId.trim(),
      datos.descripcion.trim(),
      ocurridoEn,
    );
    const incidencia = new Incidencia(Incidencia.propsDe(creada), id);
    incidencia.cambios.push(creada);
    return incidencia;
  }

  /** Eventos que hay que añadir al stream, en orden. */
  cambiosPendientes(): EventoIncidencia[] {
    return [...this.cambios];
  }

  /** Lo llama el repositorio cuando ya ha guardado los cambios pendientes. */
  marcarCambiosGuardados(): void {
    this.versionGuardada += this.cambios.length;
    this.cambios = [];
  }

  /**
   * Número de eventos guardados. Es la versión esperada al guardar
   * (concurrencia optimista): 0 significa que el stream no debe existir.
   */
  get version(): number {
    return this.versionGuardada;
  }

  get gestorId(): string {
    return this.props.gestorId;
  }

  get bicicletaId(): string {
    return this.props.bicicletaId;
  }

  get estacionId(): string {
    return this.props.estacionId;
  }

  get usuarioId(): string {
    return this.props.usuarioId;
  }

  get descripcion(): string {
    return this.props.descripcion;
  }

  get estado(): EstadoIncidencia {
    return this.props.estado;
  }

  get creadaEn(): Date {
    return this.props.creadaEn;
  }

  get tipo(): TipoIncidencia {
    return this.props.tipo;
  }
}
