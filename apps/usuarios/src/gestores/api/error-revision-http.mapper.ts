import {
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import type { ErrorAutorizacion } from '../aplicacion/servicio-revision-solicitudes';
import { SolicitudNoEncontradaError } from '../dominio/errores/solicitud-no-encontrada.error';
import { SolicitudYaRevisadaError } from '../dominio/errores/solicitud-ya-revisada.error';

/** Traduce los errores de la revisión de solicitudes a respuestas HTTP. */
export class ErrorRevisionHttpMapper {
  static aHttp(error: ErrorAutorizacion): HttpException {
    const mensaje = error.errorMessage;

    if (error instanceof SolicitudNoEncontradaError) {
      return new NotFoundException({
        codigo: 'SOLICITUD_NO_ENCONTRADA',
        mensaje,
      });
    }
    if (error instanceof SolicitudYaRevisadaError) {
      return new ConflictException({
        codigo: 'SOLICITUD_YA_REVISADA',
        mensaje,
      });
    }
    // Lo que queda: mientras estaba pendiente se creó una cuenta con su email.
    return new ConflictException({ codigo: 'SOLICITUD_DUPLICADA', mensaje });
  }
}
