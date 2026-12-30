/** Datos locales de una bici recogida que aún no se ha dejado. */
export interface BiciEnTransitoActividad {
  readonly bicicletaId: string;
  readonly estacionOrigenId: string;
  readonly recogidaEn: Date;
}
