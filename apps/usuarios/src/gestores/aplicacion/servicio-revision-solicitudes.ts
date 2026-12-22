import { Either } from '@app/shared';
import { SolicitudDuplicadaError } from '../dominio/errores/solicitud-duplicada.error';
import { SolicitudNoEncontradaError } from '../dominio/errores/solicitud-no-encontrada.error';
import { SolicitudYaRevisadaError } from '../dominio/errores/solicitud-ya-revisada.error';
import { Gestor } from '../dominio/gestor';
import { SolicitudAlta } from '../dominio/solicitud-alta';

/** Errores con los que puede fallar rechazar una solicitud. */
export type ErrorRevision =
  SolicitudNoEncontradaError | SolicitudYaRevisadaError;

/**
 * Errores con los que puede fallar autorizarla. `SolicitudDuplicadaError` si
 * mientras estaba pendiente alguien ha creado una cuenta con su email.
 */
export type ErrorAutorizacion = ErrorRevision | SolicitudDuplicadaError;

/** La solicitud ya autorizada y el gestor que se ha creado con ella. */
export interface Autorizacion {
  solicitud: SolicitudAlta;
  gestor: Gestor;
}

/** Puerto del servicio con el que el admin revisa las solicitudes (E3-85). */
export abstract class ServicioRevisionSolicitudes {
  /** Las pendientes, de la más antigua a la más reciente. */
  abstract listarPendientes(): Promise<SolicitudAlta[]>;

  /**
   * Autoriza la solicitud: crea el gestor con el plan pedido y su usuario
   * GESTOR, ya activo para iniciar sesión.
   */
  abstract autorizar(
    solicitudId: string,
  ): Promise<Either<ErrorAutorizacion, Autorizacion>>;

  /** Rechaza la solicitud. No se crea ningún gestor. */
  abstract rechazar(
    solicitudId: string,
  ): Promise<Either<ErrorRevision, SolicitudAlta>>;
}
