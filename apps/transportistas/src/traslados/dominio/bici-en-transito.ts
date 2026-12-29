/** Bici que un transportista ha recogido y todavía no ha dejado. */
export interface BiciEnTransito {
  readonly transportistaId: string;
  readonly bicicletaId: string;
  readonly estacionOrigenId: string;
  readonly recogidaEn: Date;
}
