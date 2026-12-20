import { Either } from '@app/shared';
import { EmailNoValidoError } from '../../autenticacion/dominio/errores/email-no-valido.error';
import { ContrasenaNoValidaError } from '../dominio/errores/contrasena-no-valida.error';
import { DatoSolicitudNoValidoError } from '../dominio/errores/dato-solicitud-no-valido.error';
import { PlanNoValidoError } from '../dominio/errores/plan-no-valido.error';
import { SolicitudDuplicadaError } from '../dominio/errores/solicitud-duplicada.error';
import { SolicitudAlta } from '../dominio/solicitud-alta';

/** Lo que envía el gestor al pedir el alta, tal como llega. */
export interface DatosNuevaSolicitud {
  nombre: string;
  apellidos: string;
  /** Empresa o municipio que contrata el servicio. */
  organizacion: string;
  telefono: string;
  email: string;
  /** Contraseña en claro. Se cifra antes de guardarla y no se registra. */
  contrasena: string;
  plan: string;
}

/** Errores de negocio con los que puede fallar una solicitud de alta. */
export type ErrorSolicitudAlta =
  | EmailNoValidoError
  | PlanNoValidoError
  | ContrasenaNoValidaError
  | DatoSolicitudNoValidoError
  | SolicitudDuplicadaError;

/** Puerto del servicio de solicitudes de alta de gestores. */
export abstract class ServicioSolicitudesAlta {
  /** Guarda la solicitud de un gestor, pendiente de que la revise el admin. */
  abstract solicitar(
    datos: DatosNuevaSolicitud,
  ): Promise<Either<ErrorSolicitudAlta, SolicitudAlta>>;
}
