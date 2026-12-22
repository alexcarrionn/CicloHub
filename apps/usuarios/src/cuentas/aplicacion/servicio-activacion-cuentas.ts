import { Either, UnexpectedError } from '@app/shared';
import { EmailNoValidoError } from '../../autenticacion/dominio/errores/email-no-valido.error';
import { EmailYaRegistradoError } from '../../autenticacion/dominio/errores/email-ya-registrado.error';
import {
  ErrorActivacionUsuario,
  Usuario,
} from '../../autenticacion/dominio/usuario';
import { CodigoActivacionCaducadoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-caducado.error';
import { CodigoActivacionNoEncontradoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-no-encontrado.error';
import { CodigoActivacionYaUsadoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-ya-usado.error';
import { ContrasenaNoValidaError } from '../../gestores/dominio/errores/contrasena-no-valida.error';

/** Lo que envía quien completa su alta, tal como llega de la API. */
export interface DatosActivacion {
  codigo: string;
  email: string;
  /** Contraseña en claro. Solo vive hasta que se cifra; no se registra. */
  contrasena: string;
  nombre: string;
  apellidos: string;
  telefono: string;
  /** AAAA-MM-DD */
  fechaNacimiento: string;
  aceptaPrivacidad: boolean;
}

/** Errores con los que puede fallar la activación de una cuenta. */
export type ErrorActivacionCuenta =
  | EmailNoValidoError
  | ContrasenaNoValidaError
  | ErrorActivacionUsuario
  | CodigoActivacionNoEncontradoError
  | CodigoActivacionYaUsadoError
  | CodigoActivacionCaducadoError
  | EmailYaRegistradoError
  | UnexpectedError;

/** Puerto del servicio de activación de cuentas de usuario (E3-24). */
export abstract class ServicioActivacionCuentas {
  /**
   * Crea la cuenta ACTIVA del usuario en el gestor del código y marca el
   * código como usado, las dos cosas o ninguna.
   */
  abstract activar(
    datos: DatosActivacion,
  ): Promise<Either<ErrorActivacionCuenta, Usuario>>;
}
