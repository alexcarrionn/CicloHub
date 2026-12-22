export enum EstadoEstacion {
  ACTIVA = 'ACTIVA',
  /**
   * Dada de baja (E3-109). La estación se conserva porque el histórico de las
   * bicis apunta a ella, pero ya no se usa: no admite bicis ni cambios.
   */
  BAJA = 'BAJA',
}
