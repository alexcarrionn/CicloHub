import type { AnclajesEstacion } from '../dominio/anclajes-estacion';
import type { Estacion } from '../dominio/estacion';
import type { BiciEnTransitoActividad } from '../../actividad/dominio/bici-en-transito-actividad';

export interface BiciEnTransitoDetalle extends BiciEnTransitoActividad {
  /** `null` cuando la estación de origen ya no está en el catálogo activo. */
  readonly estacionOrigenNombre: string | null;
}

/** Modelo de lectura que reúne CicloHub y la actividad del transportista. */
export interface DetalleEstacionTransportista {
  readonly estacion: Estacion;
  readonly anclajes: AnclajesEstacion;
  readonly bicisEnTransito: readonly BiciEnTransitoDetalle[];
}

/** Puerto de consulta del detalle de una estación inscrita. */
export abstract class ServicioDetalleEstacion {
  /** Devuelve `null` si la estación ya no está disponible en CicloHub. */
  abstract consultar(
    transportistaId: string,
    estacionId: string,
  ): Promise<DetalleEstacionTransportista | null>;
}
