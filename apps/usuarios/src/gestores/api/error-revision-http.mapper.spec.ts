import { HttpStatus } from '@nestjs/common';
import { SolicitudDuplicadaError } from '../dominio/errores/solicitud-duplicada.error';
import { SolicitudNoEncontradaError } from '../dominio/errores/solicitud-no-encontrada.error';
import { SolicitudYaRevisadaError } from '../dominio/errores/solicitud-ya-revisada.error';
import { EstadoSolicitud } from '../dominio/estado-solicitud';
import { ErrorRevisionHttpMapper } from './error-revision-http.mapper';

describe('ErrorRevisionHttpMapper', () => {
  it.each([
    [
      'SolicitudNoEncontradaError',
      SolicitudNoEncontradaError.create(),
      HttpStatus.NOT_FOUND,
      'SOLICITUD_NO_ENCONTRADA',
    ],
    [
      'SolicitudYaRevisadaError',
      SolicitudYaRevisadaError.create(EstadoSolicitud.AUTORIZADA),
      HttpStatus.CONFLICT,
      'SOLICITUD_YA_REVISADA',
    ],
    [
      'SolicitudDuplicadaError',
      SolicitudDuplicadaError.create(),
      HttpStatus.CONFLICT,
      'SOLICITUD_DUPLICADA',
    ],
  ])('traduce %s a %s con su código', (_nombre, error, estado, codigo) => {
    const excepcion = ErrorRevisionHttpMapper.aHttp(error);

    expect(excepcion.getStatus()).toBe(estado);
    expect(excepcion.getResponse()).toEqual({
      codigo,
      mensaje: error.errorMessage,
    });
  });
});
