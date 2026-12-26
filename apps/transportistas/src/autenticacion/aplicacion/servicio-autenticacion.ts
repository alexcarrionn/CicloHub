import { Either } from '../../compartido/dominio/either';
import { Transportista } from '../../transportistas/dominio/transportista';
import { CredencialesIncorrectasError } from '../dominio/errores/credenciales-incorrectas.error';

/** Lo que escribe el transportista al iniciar sesión, tal como llega. */
export interface Credenciales {
  email: string;
  contrasena: string;
}

/** Puerto del servicio que comprueba quién inicia sesión. */
export abstract class ServicioAutenticacion {
  /** Devuelve la cuenta a la que pertenecen las credenciales. */
  abstract validar(
    credenciales: Credenciales,
  ): Promise<Either<CredencialesIncorrectasError, Transportista>>;
}
