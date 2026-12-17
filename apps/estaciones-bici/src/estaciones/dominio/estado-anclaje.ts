/** Estado de un punto de anclaje de una estación (E3-110). */
export enum EstadoAnclaje {
  /** Se puede usar para anclar bicis. */
  OPERATIVO = 'OPERATIVO',
  /** Roto: no se usa para devolver ni para dar de alta bicis. */
  AVERIADO = 'AVERIADO',
}
