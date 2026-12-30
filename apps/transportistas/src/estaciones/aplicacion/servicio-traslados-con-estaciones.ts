import type { Traslado } from '../../actividad/dominio/traslado';

export interface TrasladoConEstaciones extends Traslado {
  readonly estacionOrigenNombre: string | null;
  readonly estacionDestinoNombre: string | null;
}

/** Puerto de consulta de traslados enriquecidos con los nombres del catálogo. */
export abstract class ServicioTrasladosConEstaciones {
  abstract consultar(transportistaId: string): Promise<TrasladoConEstaciones[]>;
}
