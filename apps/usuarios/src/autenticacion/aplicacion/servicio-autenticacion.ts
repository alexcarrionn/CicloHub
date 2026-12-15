import { Either } from '@app/shared';
import { CredencialesNoValidasError } from '../dominio/errores/credenciales-no-validas.error';
import { CuentaNoActivadaError } from '../dominio/errores/cuenta-no-activada.error';
import { EmailNoValidoError } from '../dominio/errores/email-no-valido.error';

export interface Credenciales {
  email: string;
  /** Contraseña en claro, tal como la escribe la persona. No se registra. */
  contrasena: string;
}

/** Errores de negocio con los que puede fallar un inicio de sesión. */
export type ErrorInicioSesion =
  EmailNoValidoError | CredencialesNoValidasError | CuentaNoActivadaError;

/** Puerto del servicio de autenticación. */
export abstract class ServicioAutenticacion {
  /** Comprueba las credenciales y devuelve el token de acceso. */
  abstract iniciarSesion(
    credenciales: Credenciales,
  ): Promise<Either<ErrorInicioSesion, string>>;
}
