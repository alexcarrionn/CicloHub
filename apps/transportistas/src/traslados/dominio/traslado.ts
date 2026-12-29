import type { BiciEnTransito } from './bici-en-transito';

/** Traslado terminado: la bici ha llegado a la estación de destino. */
export interface Traslado {
  readonly transportistaId: string;
  readonly bicicletaId: string;
  readonly estacionOrigenId: string;
  readonly estacionDestinoId: string;
  /** Cuándo se recogió: con la bici, identifica el traslado aunque se reintente. */
  readonly recogidaEn: Date;
  readonly fecha: Date;
}

/** El traslado que cierra una bici en tránsito al dejarla en el destino. */
export function terminarTraslado(
  bici: BiciEnTransito,
  estacionDestinoId: string,
  fecha: Date,
): Traslado {
  return {
    transportistaId: bici.transportistaId,
    bicicletaId: bici.bicicletaId,
    estacionOrigenId: bici.estacionOrigenId,
    estacionDestinoId,
    recogidaEn: bici.recogidaEn,
    fecha,
  };
}
