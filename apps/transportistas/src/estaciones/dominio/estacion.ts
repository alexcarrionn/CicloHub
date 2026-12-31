/**
 * Estación de CicloHub, con lo que necesita el transportista. Es de solo
 * lectura: los datos son de CicloHub y no se guardan en esta app.
 */
export interface Estacion {
  readonly id: string;
  /** Calle y número. */
  readonly nombre: string;
  readonly codigoPostal: string;
  /** Número de anclajes. */
  readonly capacidad: number;
  readonly estado: 'ACTIVA' | 'BAJA';
  readonly tieneHuecosLibres: boolean;
  readonly tieneBicisDisponibles: boolean;
}
