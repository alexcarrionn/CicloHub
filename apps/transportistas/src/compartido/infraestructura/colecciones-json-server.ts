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
