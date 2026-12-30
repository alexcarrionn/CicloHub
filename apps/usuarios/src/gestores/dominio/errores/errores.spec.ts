import { EstadoSolicitud } from '../estado-solicitud';
import { ContrasenaNoValidaError } from './contrasena-no-valida.error';
import { DatoSolicitudNoValidoError } from './dato-solicitud-no-valido.error';
import { PlanNoValidoError } from './plan-no-valido.error';
import { SolicitudDuplicadaError } from './solicitud-duplicada.error';
import { SolicitudNoEncontradaError } from './solicitud-no-encontrada.error';
import { SolicitudYaRevisadaError } from './solicitud-ya-revisada.error';

// El texto llega al cliente en el campo `mensaje`: es parte de la respuesta.
describe('Errores de las solicitudes de alta', () => {
  it.each([
    [ContrasenaNoValidaError.create(), 'La contraseña es demasiado corta'],
    [
      DatoSolicitudNoValidoError.create('telefono'),
      'El campo telefono no es válido',
    ],
    [
      PlanNoValidoError.create(),
      'El plan no es válido: tiene que ser BASICO o PREMIUM',
    ],
    [
      SolicitudDuplicadaError.create(),
      'Ya existe una solicitud o una cuenta con ese email',
    ],
    [SolicitudNoEncontradaError.create(), 'No existe la solicitud de alta'],
    [
      SolicitudYaRevisadaError.create(EstadoSolicitud.RECHAZADA),
      'La solicitud ya está revisada (RECHAZADA)',
    ],
  ])('%#: el mensaje explica qué ha pasado', (error, mensaje) => {
    expect(error.errorMessage).toBe(mensaje);
  });
});
