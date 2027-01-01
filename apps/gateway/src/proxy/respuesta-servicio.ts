import type { IncomingMessage } from 'node:http';
import { reescribirLocation } from './location';

/**
 * Manejador de `proxyRes` para los proxies de la pasarela. Devuelve el prefijo
 * /api/v1 al Location y quita `X-Powered-By`: helmet la quita de las respuestas
 * de la pasarela, pero http-proxy copia tal cual las de los microservicios, y
 * así se vería que por detrás hay Express.
 */
export function prepararRespuestaServicio(
  respuestaServicio: IncomingMessage,
): void {
  reescribirLocation(respuestaServicio);
  // eslint-disable-next-line no-param-reassign -- http-proxy solo deja cambiar la respuesta modificando su objeto
  delete respuestaServicio.headers['x-powered-by'];
}
