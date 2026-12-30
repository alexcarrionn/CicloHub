import type { TrasladosDelMes } from '../../compartido/dominio/traslados-por-mes';
import type { AnclajesEstacion } from '../../estaciones/dominio/anclajes-estacion';

export interface OcupacionEstaciones {
  /** Todas las bicis ancladas, sea cual sea su estado. */
  readonly bicicletas: number;
  /** Anclajes operativos sin bicicleta. */
  readonly huecosLibres: number;
}

export interface DatosGraficas {
  readonly trasladosPorMes: readonly TrasladosDelMes[];
  /** `null` si no se han podido leer los anclajes de CicloHub. */
  readonly ocupacion: OcupacionEstaciones | null;
}

export function resumirOcupacion(
  estaciones: readonly AnclajesEstacion[],
): OcupacionEstaciones {
  let bicicletas = 0;
  let huecosLibres = 0;
  estaciones.forEach(({ anclajes }) => {
    anclajes.forEach((anclaje) => {
      if (anclaje.bicicletaId !== null) {
        bicicletas += 1;
      } else if (anclaje.estado === 'OPERATIVO') {
        huecosLibres += 1;
      }
    });
  });
  return { bicicletas, huecosLibres };
}
