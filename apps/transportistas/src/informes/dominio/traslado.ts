/** Traslado terminado: la bici se recogió en una estación y se dejó en otra. */
export interface Traslado {
  readonly bicicletaId: string;
  readonly estacionOrigenId: string;
  readonly estacionDestinoId: string;
  readonly fecha: Date;
}
