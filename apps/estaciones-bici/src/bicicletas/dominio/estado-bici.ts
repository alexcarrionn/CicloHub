/** Estado de las bicicletas que gestionan los gestores */
export enum EstadoBici {
  /** Bicicleta disponible para alquilar */
  DISPONIBLE = 'DISPONIBLE',
  /** Bicicleta alquilada por un usuario */
  ALQUILADA = 'ALQUILADA',
  /** Bicicleta en transito */
  EN_TRANSITO = 'EN_TRANSITO',
  /** Bicicleta no disponible por que esta rota */
  NO_DISPONIBLE = 'NO_DISPONIBLE',
  /** Bicicleta dada de baja */
  BAJA = 'BAJA',
}
