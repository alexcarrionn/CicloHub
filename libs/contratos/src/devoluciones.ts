/**
 * Llamada síncrona de prestamos a estaciones-bici al devolver una bici (E3-72):
 * hace falta saber al momento si la estación tiene un anclaje libre. La ruta
 * no pasa por la pasarela, que solo reenvía las rutas públicas.
 */
export const RUTA_INTERNA_DEVOLUCIONES = '/interno/devoluciones';

/** Cuerpo de la petición. El gestor y el usuario salen del token reenviado. */
export interface SolicitudOcuparAnclaje {
  /**
   * Id nuevo en cada intento de devolver. `LiberarAnclaje` lleva el mismo, así
   * la compensación de un intento fallido no deshace un reintento que sí fue
   * bien (con `alquilerId` no se distinguen).
   */
  intentoId: string;
  alquilerId: string;
  bicicletaId: string;
  estacionId: string;
  /** Si es true, la bici queda anclada pero `NO_DISPONIBLE`. */
  averiada: boolean;
}
