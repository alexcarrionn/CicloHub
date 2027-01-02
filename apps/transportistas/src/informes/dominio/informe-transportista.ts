import type { ActividadTransportista } from '../../actividad/dominio/actividad-transportista';
import {
  agruparTrasladosPorMes,
  type TrasladosDelMes,
} from '../../compartido/dominio/traslados-por-mes';
import { ZONA_HORARIA_CICLOHUB } from '../../compartido/zona-horaria';
import type { Estacion } from '../../estaciones/dominio/estacion';

/** Los meses se cuentan en hora de Madrid, como el resto de CicloHub. */
export const ZONA_HORARIA_INFORME = ZONA_HORARIA_CICLOHUB;

export type { TrasladosDelMes };

export interface DatosInforme {
  readonly transportista: { readonly id: string; readonly nombre: string };
  readonly actividad: ActividadTransportista;
  readonly generadoEn: Date;
  /**
   * Estaciones activas de CicloHub, para sacar los datos de las inscritas.
   * `null` si CicloHub no ha respondido: el informe sale solo con los id.
   */
  readonly estaciones?: readonly Estacion[] | null;
}

/**
 * Una estación inscrita en el informe. Si CicloHub no la devuelve (dada de
 * baja) o no ha respondido, solo se conoce su id y `datos` es `null`.
 */
export interface EstacionDelInforme {
  readonly id: string;
  readonly datos: Pick<
    Estacion,
    'nombre' | 'codigoPostal' | 'capacidad' | 'tieneHuecosLibres'
  > | null;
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
      estaciones:
        datos.estaciones === undefined || datos.estaciones === null
          ? null
          : datos.estaciones.map((estacion) => ({ ...estacion })),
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

  /** `false` si CicloHub no ha respondido y solo hay identificadores. */
  get conDatosDeEstaciones(): boolean {
    return (
      this.datos.estaciones !== null && this.datos.estaciones !== undefined
    );
  }

  /** Las estaciones inscritas con su dirección, capacidad y huecos. */
  get detalleEstacionesInscritas(): readonly EstacionDelInforme[] {
    const porId = new Map(
      (this.datos.estaciones ?? []).map((estacion) => [estacion.id, estacion]),
    );
    return this.estacionesInscritas.map((id) => {
      const estacion = porId.get(id);
      return {
        id,
        datos: estacion
          ? {
              nombre: estacion.nombre,
              codigoPostal: estacion.codigoPostal,
              capacidad: estacion.capacidad,
              tieneHuecosLibres: estacion.tieneHuecosLibres,
            }
          : null,
      };
    });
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
