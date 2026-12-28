/**
 * Por qué se abre una incidencia: un usuario devuelve una bici averiada
 * (E3-18) o intenta devolverla en una estación sin anclajes libres (E3-112).
 */
export enum TipoIncidencia {
  AVERIA = 'AVERIA',
  ESTACION_LLENA = 'ESTACION_LLENA',
}
