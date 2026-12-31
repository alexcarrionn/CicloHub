/** Estados de bicicleta que devuelve la API de CicloHub en cada anclaje. */
export type EstadoBicicletaAnclada =
  'DISPONIBLE' | 'ALQUILADA' | 'EN_TRANSITO' | 'NO_DISPONIBLE' | 'BAJA';

/** Anclaje de CicloHub y, si está ocupado, el identificador de su bicicleta. */
export interface AnclajeEstacion {
  readonly numero: number;
  readonly estado: 'OPERATIVO' | 'AVERIADO';
  readonly bicicletaId: string | null;
  readonly bicicletaEstado: EstadoBicicletaAnclada | null;
}

/** Anclajes de una estación y capacidad útil devueltos por CicloHub. */
export interface AnclajesEstacion {
  readonly estacionId: string;
  readonly capacidad: number;
  readonly capacidadUtil: number;
  readonly anclajes: readonly AnclajeEstacion[];
}
