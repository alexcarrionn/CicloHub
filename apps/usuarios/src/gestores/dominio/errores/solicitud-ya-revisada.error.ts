import { DomainError } from '@app/shared';
import { EstadoSolicitud } from '../estado-solicitud';

/** El admin intenta autorizar o rechazar una solicitud que ya no está pendiente. */
export class SolicitudYaRevisadaError implements DomainError {
  readonly errorMessage: string;

  private constructor(readonly estado: EstadoSolicitud) {
    this.errorMessage = `La solicitud ya está revisada (${estado})`;
  }

  static create(estado: EstadoSolicitud): SolicitudYaRevisadaError {
    return new SolicitudYaRevisadaError(estado);
  }
}
