import type { ActividadTransportista } from '../../actividad/dominio/actividad-transportista';
import type { Traslado } from '../../actividad/dominio/traslado';
import { ZONA_HORARIA_CICLOHUB } from '../../compartido/zona-horaria';

/** Los meses se cuentan en hora de Madrid, como el resto de CicloHub. */
export const ZONA_HORARIA_INFORME = ZONA_HORARIA_CICLOHUB;

export interface TrasladosDelMes {
  /** Mes en formato `AAAA-MM`. */
  readonly mes: string;
  readonly total: number;
}

export interface DatosInforme {
  readonly transportista: { readonly id: string; readonly nombre: string };
  readonly actividad: ActividadTransportista;
  readonly generadoEn: Date;
}

const formateadorMes = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA_INFORME,
  year: 'numeric',
  month: '2-digit',
});

function mesDe(fecha: Date): string {
  const partes = formateadorMes.formatToParts(fecha);
  const anio = partes.find((parte) => parte.type === 'year')?.value;
  const mes = partes.find((parte) => parte.type === 'month')?.value;
  return `${anio}-${mes}`;
}

function mesSiguiente(mes: string): string {
  const [anio, numeroMes] = mes.split('-').map(Number);
  return numeroMes === 12
    ? `${anio + 1}-01`
    : `${anio}-${String(numeroMes + 1).padStart(2, '0')}`;
}

/**
 * Resumen del trabajo de un transportista. Es un objeto de valor: se crea con
 * todos sus datos y no cambia, así el PDF y sus gráficas salen de lo mismo.
 */
export class InformeTransportista {
  private constructor(private readonly datos: DatosInforme) {}

  static crear(datos: DatosInforme): InformeTransportista {
    return new InformeTransportista({
      ...datos,
      actividad: {
        estacionesInscritas: [...datos.actividad.estacionesInscritas],
        bicisEnTransito: datos.actividad.bicisEnTransito.map((bici) => ({
          ...bici,
          recogidaEn: new Date(bici.recogidaEn.getTime()),
        })),
        traslados: [...datos.actividad.traslados],
      },
    });
  }

  get transportista(): { readonly id: string; readonly nombre: string } {
    return this.datos.transportista;
  }

  get generadoEn(): Date {
    return this.datos.generadoEn;
  }

  get estacionesInscritas(): readonly string[] {
    return this.datos.actividad.estacionesInscritas;
  }

  get bicisEnTransito(): readonly string[] {
    return this.datos.actividad.bicisEnTransito.map(
      ({ bicicletaId }) => bicicletaId,
    );
  }

  get totalTraslados(): number {
    return this.datos.actividad.traslados.length;
  }

  /**
   * Traslados de cada mes, del primero al último con actividad y sin huecos:
   * un mes sin traslados sale con 0 para que la gráfica no se salte meses.
   */
  get trasladosPorMes(): readonly TrasladosDelMes[] {
    const totales = new Map<string, number>();
    this.datos.actividad.traslados.forEach((traslado: Traslado) => {
      const mes = mesDe(traslado.fecha);
      totales.set(mes, (totales.get(mes) ?? 0) + 1);
    });
    if (totales.size === 0) {
      return [];
    }

    const meses = [...totales.keys()].sort();
    const ultimo = meses[meses.length - 1];
    const resultado: TrasladosDelMes[] = [];
    for (let mes = meses[0]; mes <= ultimo; mes = mesSiguiente(mes)) {
      resultado.push({ mes, total: totales.get(mes) ?? 0 });
    }
    return resultado;
  }

  get sinActividad(): boolean {
    return (
      this.totalTraslados === 0 &&
      this.estacionesInscritas.length === 0 &&
      this.bicisEnTransito.length === 0
    );
  }
}
