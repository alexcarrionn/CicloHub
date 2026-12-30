import type { ActividadTransportista } from '../../actividad/dominio/actividad-transportista';
import {
  agruparTrasladosPorMes,
  type TrasladosDelMes,
} from '../../compartido/dominio/traslados-por-mes';
import { ZONA_HORARIA_CICLOHUB } from '../../compartido/zona-horaria';

/** Los meses se cuentan en hora de Madrid, como el resto de CicloHub. */
export const ZONA_HORARIA_INFORME = ZONA_HORARIA_CICLOHUB;

export type { TrasladosDelMes };

export interface DatosInforme {
  readonly transportista: { readonly id: string; readonly nombre: string };
  readonly actividad: ActividadTransportista;
  readonly generadoEn: Date;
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
    return agruparTrasladosPorMes(this.datos.actividad.traslados);
  }

  get sinActividad(): boolean {
    return (
      this.totalTraslados === 0 &&
      this.estacionesInscritas.length === 0 &&
      this.bicisEnTransito.length === 0
    );
  }
}
