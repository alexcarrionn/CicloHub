/** Colecciones de datos locales que json-server expone a la aplicación. */
export const COLECCIONES = {
  INSCRIPCIONES: 'inscripciones',
  BICIS_EN_TRANSITO: 'bicisEnTransito',
  TRASLADOS: 'traslados',
} as const;

/** Modelo de persistencia compartido por los contextos de estaciones y actividad. */
export interface InscripcionJson {
  id: string;
  transportistaId: string;
  estacionId: string;
}

/** Bici en tránsito tal como se guarda; json-server asigna el `id`. */
export interface BiciEnTransitoPersistencia {
  id: string;
  transportistaId: string;
  bicicletaId: string;
  estacionOrigenId: string;
  recogidaEn: string;
}

/** Traslado tal como se guarda: ambas fechas están serializadas como ISO. */
export interface TrasladoPersistencia {
  id: string;
  transportistaId: string;
  bicicletaId: string;
  estacionOrigenId: string;
  estacionDestinoId: string;
  recogidaEn: string;
  fecha: string;
}
