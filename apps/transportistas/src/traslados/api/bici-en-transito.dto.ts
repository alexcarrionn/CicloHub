import type { BiciEnTransito } from '../dominio/bici-en-transito';

/** Bici en tránsito tal como la recibe el navegador. */
export interface BiciEnTransitoDto {
  bicicletaId: string;
  estacionOrigenId: string;
  recogidaEn: string;
}

/** Respuesta de recoger y dejar: la lista de bicis en tránsito actualizada. */
export interface RespuestaTrasladoDto {
  bicisEnTransito: BiciEnTransitoDto[];
}

export function aRespuestaTraslado(
  bicis: BiciEnTransito[],
): RespuestaTrasladoDto {
  return {
    bicisEnTransito: bicis.map((bici) => ({
      bicicletaId: bici.bicicletaId,
      estacionOrigenId: bici.estacionOrigenId,
      recogidaEn: bici.recogidaEn.toISOString(),
    })),
  };
}
