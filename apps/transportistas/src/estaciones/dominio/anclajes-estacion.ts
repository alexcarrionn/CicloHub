/** Anclaje de CicloHub y, si está ocupado, el identificador de su bicicleta. */
export interface AnclajeEstacion {
  readonly numero: number;
  readonly estado: 'OPERATIVO' | 'AVERIADO';
  readonly bicicletaId: string | null;
}

/** Anclajes de una estación y capacidad útil devueltos por CicloHub. */
export interface AnclajesEstacion {
  readonly estacionId: string;
  readonly capacidad: number;
  readonly capacidadUtil: number;
  readonly anclajes: readonly AnclajeEstacion[];
}
