import {
  AggregateRoot,
  Either,
  left,
  right,
  UniqueEntityID,
} from '@app/shared';
import { DatosPersonales } from './datos-personales';
import { CuentaNoActivadaError } from './errores/cuenta-no-activada.error';
import { DatoPersonalNoValidoError } from './errores/dato-personal-no-valido.error';
import { EdadMinimaNoAlcanzadaError } from './errores/edad-minima-no-alcanzada.error';
import { FaltanDatosPersonalesError } from './errores/faltan-datos-personales.error';
import { GestorDeUsuarioNoValidoError } from './errores/gestor-de-usuario-no-valido.error';
import { PoliticaNoAceptadaError } from './errores/politica-no-aceptada.error';
import { Email } from './email';
import { EstadoUsuario } from './estado-usuario';
import { Rol } from './rol';

/** Edad mínima para poder darse de alta */
export const EDAD_MINIMA = 16;

export interface UsuarioProps {
  email: Email;
  /** Hash de la contraseña. Nunca la contraseña en claro. */
  hashContrasena: string;
  rol: Rol;
  estado: EstadoUsuario;
  /** Gestor al que pertenece, o `null` si es un ADMIN. */
  gestorId: string | null;
  /** Obligatorios en un USUARIO. Un ADMIN o un GESTOR pueden no tenerlos. */
  datosPersonales: DatosPersonales | null;
  /**
   * Cuándo aceptó la política de privacidad (E3-82). Lo acepta el USUARIO al
   * activar su cuenta; un ADMIN o un GESTOR lo tienen a `null`.
   */
  privacidadAceptadaEn: Date | null;
}

/** Datos para que un usuario complete su alta con un código (E3-24). */
export interface NuevoUsuarioConCodigo {
  email: Email;
  hashContrasena: string;
  /** El del código de activación, nunca uno que llegue en la petición. */
  gestorId: string;
  datosPersonales: DatosPersonales;
  aceptaPrivacidad: boolean;
  /** Momento de la activación: queda como fecha de aceptación de la política. */
  ahora: Date;
  /** Día de hoy en hora de Madrid, con formato AAAA-MM-DD, para la edad. */
  hoy: string;
}

/** Errores posibles al activar una cuenta con código. */
export type ErrorActivacionUsuario =
  | PoliticaNoAceptadaError
  | DatoPersonalNoValidoError
  | EdadMinimaNoAlcanzadaError
  | GestorDeUsuarioNoValidoError
  | FaltanDatosPersonalesError;

/**
 * Persona que entra en CicloHub, con su rol. El plan y los límites no están
 * aquí: son del `Gestor`, la organización a la que apunta `gestorId`.
 */
export class Usuario extends AggregateRoot<UsuarioProps> {
  private constructor(props: UsuarioProps, id?: UniqueEntityID) {
    super(props, id);
  }

  /** Para reconstruir un usuario guardado se le pasa su `id`. */
  static create(
    props: UsuarioProps,
    id?: UniqueEntityID,
  ): Either<
    GestorDeUsuarioNoValidoError | FaltanDatosPersonalesError,
    Usuario
  > {
    const usuario = new Usuario({ ...props }, id);

    if (!usuario.tieneGestorValido()) {
      return left(GestorDeUsuarioNoValidoError.create());
    }

    if (!usuario.tieneDatosNecesarios()) {
      return left(FaltanDatosPersonalesError.create());
    }

    return right(usuario);
  }

  /**
   * Alta de un USUARIO con el código que le dio su gestor (E3-24). Queda
   * ACTIVO, en el gestor del código y con la aceptación de la política fechada.
   * Las comprobaciones siguen el orden de los criterios de aceptación.
   */
  static activarConCodigo(
    datos: NuevoUsuarioConCodigo,
  ): Either<ErrorActivacionUsuario, Usuario> {
    const { fechaNacimiento } = datos.datosPersonales;

    if (!datos.aceptaPrivacidad) {
      return left(PoliticaNoAceptadaError.create());
    }

    // Una fecha futura es una fecha no válida, igual que una mal escrita.
    if (Usuario.esFutura(fechaNacimiento, datos.hoy)) {
      return left(DatoPersonalNoValidoError.create('fechaNacimiento'));
    }

    if (!Usuario.alcanzaEdadMinima(fechaNacimiento, datos.hoy)) {
      return left(EdadMinimaNoAlcanzadaError.create());
    }

    return Usuario.create({
      email: datos.email,
      hashContrasena: datos.hashContrasena,
      rol: Rol.USUARIO,
      estado: EstadoUsuario.ACTIVO,
      gestorId: datos.gestorId,
      datosPersonales: datos.datosPersonales,
      privacidadAceptadaEn: datos.ahora,
    });
  }

  get email(): Email {
    return this.props.email;
  }

  get hashContrasena(): string {
    return this.props.hashContrasena;
  }

  get rol(): Rol {
    return this.props.rol;
  }

  get estado(): EstadoUsuario {
    return this.props.estado;
  }

  get gestorId(): string | null {
    return this.props.gestorId;
  }

  get datosPersonales(): DatosPersonales | null {
    return this.props.datosPersonales;
  }

  get privacidadAceptadaEn(): Date | null {
    return this.props.privacidadAceptadaEn;
  }

  /**
   * Solo un usuario ACTIVO puede iniciar sesión. Se compara con ACTIVO, y no
   * con PENDIENTE, para que cualquier estado nuevo quede rechazado por defecto.
   */
  comprobarActivo(): Either<CuentaNoActivadaError, void> {
    if (this.props.estado !== EstadoUsuario.ACTIVO) {
      return left(CuentaNoActivadaError.create());
    }
    return right(undefined);
  }

  /** Un ADMIN no pertenece a ningún gestor; un GESTOR y un USUARIO, siempre. */
  private tieneGestorValido(): boolean {
    if (this.props.rol === Rol.ADMIN) {
      return this.props.gestorId === null;
    }
    return this.props.gestorId !== null;
  }

  /**
   * Si `fecha` es posterior a `hoy`. Las dos van como AAAA-MM-DD, un formato
   * que ordenado como texto queda ordenado por fecha, sin pasar por `Date`.
   */
  private static esFutura(fecha: string, hoy: string): boolean {
    return fecha > hoy;
  }

  /**
   * Si quien nació en `fecha` cumple `EDAD_MINIMA` años en `hoy` o antes. Se
   * suma la edad al año y se compara el texto: quien nació un 29 de febrero
   * cumple el 1 de marzo en los años que no son bisiestos.
   */
  private static alcanzaEdadMinima(fecha: string, hoy: string): boolean {
    const anio = Number(fecha.slice(0, 4)) + EDAD_MINIMA;
    const cumpleanos = `${String(anio).padStart(4, '0')}${fecha.slice(4)}`;
    return cumpleanos <= hoy;
  }

  /** El alta de un gestor solo pide email, contraseña y plan. */
  private tieneDatosNecesarios(): boolean {
    return (
      this.props.rol !== Rol.USUARIO || this.props.datosPersonales !== null
    );
  }
}
