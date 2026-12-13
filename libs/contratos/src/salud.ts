import { NombreServicio } from './servicios';

/** Respuesta de la comprobación de salud de la pasarela o de un servicio. */
export interface RespuestaSalud {
  servicio: NombreServicio | 'gateway';
  estado: 'ok';
}

/**
 * Ruta HTTP de la comprobación de salud. La exponen la pasarela y todos los
 * microservicios (`GET /salud`), y la usan el HEALTHCHECK de Docker y la
 * pasarela en `GET /salud/servicios`.
 */
export const RUTA_SALUD = 'salud';
