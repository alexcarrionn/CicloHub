import {
  AggregateRoot,
  Either,
  left,
  right,
  UniqueEntityID,
} from '@app/shared';
import { DatosPersonales } from './datos-personales';
import { CuentaNoActivadaError } from './errores/cuenta-no-activada.error';
import { FaltanDatosPersonalesError } from './errores/faltan-datos-personales.error';
import { GestorDeUsuarioNoValidoError } from './errores/gestor-de-usuario-no-valido.error';
import { Email } from './email';
import { EstadoUsuario } from './estado-usuario';
import { Rol } from './rol';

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
}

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

  /** El alta de un gestor solo pide email, contraseña y plan. */
  private tieneDatosNecesarios(): boolean {
    return (
      this.props.rol !== Rol.USUARIO || this.props.datosPersonales !== null
    );
  }
}
