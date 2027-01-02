import type { IncomingMessage } from 'node:http';
import { prepararRespuestaServicio } from './respuesta-servicio';

function respuesta(headers: IncomingMessage['headers']): IncomingMessage {
  return { headers } as IncomingMessage;
}

describe('prepararRespuestaServicio', () => {
  it('quita X-Powered-By para no revelar que el servicio usa Express', () => {
    const servicio = respuesta({
      'x-powered-by': 'Express',
      'content-type': 'application/json',
    });

    prepararRespuestaServicio(servicio);

    expect(servicio.headers).toEqual({ 'content-type': 'application/json' });
  });

  it('devuelve el prefijo /api/v1 al Location', () => {
    const servicio = respuesta({ location: '/estaciones/1' });

    prepararRespuestaServicio(servicio);

    expect(servicio.headers.location).toBe('/api/v1/estaciones/1');
  });

  it('no añade cabeceras si el servicio no manda ninguna', () => {
    const servicio = respuesta({});

    prepararRespuestaServicio(servicio);

    expect(servicio.headers).toEqual({});
  });
});
