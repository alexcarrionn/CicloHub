import { Either } from '../../compartido/dominio/either';
import { EmailRepetidoError } from '../dominio/errores/email-repetido.error';
import {
  CampoRegistro,
  RegistroNoValidoError,
} from '../dominio/errores/registro-no-valido.error';
import { Transportista } from '../dominio/transportista';

/** Lo que escribe el transportista al registrarse, tal como llega. */
export type DatosRegistro = Record<CampoRegistro, string>;

export type ErrorRegistro = RegistroNoValidoError | EmailRepetidoError;

/** Puerto del servicio de cuentas de transportistas. */
export abstract class ServicioTransportistas {
  /** Crea la cuenta con la contraseña cifrada. */
  abstract registrar(
    datos: DatosRegistro,
  ): Promise<Either<ErrorRegistro, Transportista>>;
}
