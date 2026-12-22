import type { IncomingMessage } from 'node:http';

const PREFIJO_VERSION = '/api/v1/';

// Ya lleva el prefijo: se deja igual, para no poner /api/v1 dos veces
function conPrefijo(ruta: string): string {
  if (
    ruta.startsWith(PREFIJO_VERSION) ||
    ruta === PREFIJO_VERSION.slice(0, -1)
  ) {
    return ruta;
  }
  // PREFIJO_VERSION ya acaba en «/», así que se quita la barra inicial de la ruta
  return PREFIJO_VERSION + ruta.slice(1);
}

/** Esta funcion se ha creado ya que la pasarela quita el prefijo al reenviar asi que lo tenemos que devolver en la respuesta. */
export function anadirVersionALocation(
  location: string | undefined,
): string | undefined {
  if (location === undefined || location === null) {
    return undefined;
  }
  // Cuando tenemos una ruta absoluta
  if (URL.canParse(location)) {
    const url = new URL(location);
    url.pathname = conPrefijo(url.pathname);
    return url.toString();
  }

  // Cuando tenemos una ruta relativa
  if (location.startsWith('/')) {
    return conPrefijo(location);
  }

  return location;
}

/**
 * Manejador de `proxyRes` para los proxies de la pasarela. http-proxy lanza el
 * evento antes de copiar las cabeceras al cliente, así que basta con cambiar la
 * del servicio. Solo se toca si existe: una cabecera con valor `undefined` haría
 * fallar la respuesta.
 */
export function reescribirLocation(respuestaServicio: IncomingMessage): void {
  const { location } = respuestaServicio.headers;
  if (location !== undefined) {
    // eslint-disable-next-line no-param-reassign -- http-proxy solo deja cambiar la respuesta modificando su objeto
    respuestaServicio.headers.location = anadirVersionALocation(location);
  }
}
