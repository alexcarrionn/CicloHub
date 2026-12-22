import {
  AggregateRoot,
  Either,
  left,
  right,
  UniqueEntityID,
} from '@app/shared';
import { FORMATO_TELEFONO } from '../../autenticacion/dominio/datos-personales';
import { Email } from '../../autenticacion/dominio/email';
import {
  CampoSolicitud,
  DatoSolicitudNoValidoError,
} from './errores/dato-solicitud-no-valido.error';
import { SolicitudYaRevisadaError } from './errores/solicitud-ya-revisada.error';
import { EstadoSolicitud } from './estado-solicitud';
import { Plan } from './plan';

/** Lo que envía el gestor al pedir el alta, ya con la contraseña cifrada. */
export interface DatosSolicitud {
  nombre: string;
  apellidos: string;
  /** Empresa o municipio que contrata el servicio. */
  organizacion: string;
  telefono: string;
  email: Email;
  /** Hash de la contraseña. Nunca la contraseña en claro. */
  hashContrasena: string;
  plan: Plan;
}

export interface SolicitudAltaProps extends DatosSolicitud {
  estado: EstadoSolicitud;
}

/**
 * Petición de un gestor para darse de alta con un plan. No es todavía un
 * gestor: el admin la revisa y, si la autoriza, se crea el gestor (E3-85).
 * No lleva `gestorId` porque no pertenece a ninguno.
 */
export class SolicitudAlta extends AggregateRoot<SolicitudAltaProps> {
  private constructor(props: SolicitudAltaProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /** Solicitud nueva: siempre empieza pendiente de revisión. */
  static solicitar(
    datos: DatosSolicitud,
  ): Either<DatoSolicitudNoValidoError, SolicitudAlta> {
    return SolicitudAlta.create({
      ...datos, // ... spread con los datos para crear el nuevo objeto SolicitudAltaProps
      estado: EstadoSolicitud.PENDIENTE,
    });
  }

  /** Para reconstruir una solicitud guardada se le pasa su `id`. */
  static create(
    props: SolicitudAltaProps,
    id?: UniqueEntityID,
  ): Either<DatoSolicitudNoValidoError, SolicitudAlta> {
    // Primero normalizamos
    const normalizadas: SolicitudAltaProps = {
      ...props,
      nombre: props.nombre.trim(),
      apellidos: props.apellidos.trim(),
      organizacion: props.organizacion.trim(),
      telefono: props.telefono.replace(/\s/g, ''),
    };

    const campoNoValido = SolicitudAlta.primerCampoNoValido(normalizadas);
    if (campoNoValido !== null) {
      return left(DatoSolicitudNoValidoError.create(campoNoValido));
    }

    return right(new SolicitudAlta(normalizadas, id));
  }

  get nombre(): string {
    return this.props.nombre;
  }

  get apellidos(): string {
    return this.props.apellidos;
  }

  get organizacion(): string {
    return this.props.organizacion;
  }

  get telefono(): string {
    return this.props.telefono;
  }

  get email(): Email {
    return this.props.email;
  }

  get hashContrasena(): string {
    return this.props.hashContrasena;
  }

  get plan(): Plan {
    return this.props.plan;
  }

  get estado(): EstadoSolicitud {
    return this.props.estado;
  }

  estaPendiente(): boolean {
    return this.props.estado === EstadoSolicitud.PENDIENTE;
  }

  /**
   * El admin la acepta. Crear el gestor y su usuario no es cosa de la
   * solicitud: lo hace el servicio de aplicación con el `Gestor`.
   */
  autorizar(): Either<SolicitudYaRevisadaError, void> {
    return this.revisar(EstadoSolicitud.AUTORIZADA);
  }

  /** El admin la rechaza. No se crea ningún gestor. */
  rechazar(): Either<SolicitudYaRevisadaError, void> {
    return this.revisar(EstadoSolicitud.RECHAZADA);
  }

  /** Solo se revisa una vez: autorizada o rechazada ya no cambia. */
  private revisar(
    nuevoEstado: EstadoSolicitud,
  ): Either<SolicitudYaRevisadaError, void> {
    if (!this.estaPendiente()) {
      return left(SolicitudYaRevisadaError.create(this.props.estado));
    }
    this.props.estado = nuevoEstado;
    return right(undefined);
  }

  /** El primer campo vacío o con mal formato, o `null` si todos valen. */
  private static primerCampoNoValido(
    props: SolicitudAltaProps,
  ): CampoSolicitud | null {
    const obligatorios: CampoSolicitud[] = [
      'nombre',
      'apellidos',
      'organizacion',
    ];
    const vacio = obligatorios.find((campo) => props[campo] === '');
    if (vacio !== undefined) {
      return vacio;
    }
    if (!FORMATO_TELEFONO.test(props.telefono)) {
      return 'telefono';
    }
    return null;
  }
}
