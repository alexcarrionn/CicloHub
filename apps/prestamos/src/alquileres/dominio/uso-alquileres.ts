import { Alquiler } from './alquiler';
import { PeriodoUso } from './periodo-uso';

const MILISEGUNDOS_POR_MINUTO = 60_000;

/** Reglas de cómputo del uso ya consumido por alquileres finalizados. */
export class UsoAlquileres {
  /** Suma duración real de alquileres iniciados dentro del periodo indicado. */
  static milisegundosConsumidos(
    alquileres: Alquiler[],
    periodo: PeriodoUso,
  ): number {
    return alquileres.reduce((total, alquiler) => {
      const inicio = alquiler.inicio.getTime();
      const duracion = alquiler.duracionMilisegundos;
      if (
        inicio < periodo.desde.getTime() ||
        inicio >= periodo.hasta.getTime() ||
        duracion === null
      ) {
        return total;
      }
      return total + duracion;
    }, 0);
  }

  /** El límite se alcanza al llegar exactamente al total permitido. */
  static haAlcanzadoLimite(
    alquileres: Alquiler[],
    periodo: PeriodoUso,
    limiteMinutos: number | null,
  ): boolean {
    if (limiteMinutos === null) {
      return false;
    }
    return (
      this.milisegundosConsumidos(alquileres, periodo) >=
      limiteMinutos * MILISEGUNDOS_POR_MINUTO
    );
  }
}
