import type { Idioma } from '../../idioma';

export interface TextosInforme {
  readonly titulo: string;
  readonly transportista: string;
  readonly generadoEl: string;
  readonly resumen: string;
  readonly concepto: string;
  readonly total: string;
  readonly estacionesInscritas: string;
  readonly bicisEnTransito: string;
  readonly trasladosHechos: string;
  readonly trasladosPorMes: string;
  readonly mes: string;
  readonly ninguna: string;
  readonly direccion: string;
  readonly codigoPostal: string;
  readonly anclajes: string;
  readonly huecosLibres: string;
  readonly si: string;
  readonly no: string;
  readonly estacionNoEncontrada: string;
  readonly estacionesSinDatos: string;
  readonly sinTraslados: string;
  readonly nombreFichero: string;
}

/** Textos del PDF en los dos idiomas de la app. */
export const TEXTOS_INFORME: Readonly<Record<Idioma, TextosInforme>> = {
  es: {
    titulo: 'Informe del transportista',
    transportista: 'Transportista',
    generadoEl: 'Generado el',
    resumen: 'Resumen',
    concepto: 'Concepto',
    total: 'Total',
    estacionesInscritas: 'Estaciones en las que estoy inscrito',
    bicisEnTransito: 'Bicis en tránsito',
    trasladosHechos: 'Traslados hechos',
    trasladosPorMes: 'Traslados por mes',
    mes: 'Mes',
    ninguna: 'Ninguna',
    direccion: 'Dirección',
    codigoPostal: 'Código postal',
    anclajes: 'Anclajes',
    huecosLibres: 'Huecos libres',
    si: 'Sí',
    no: 'No',
    estacionNoEncontrada: 'Dada de baja o no encontrada',
    estacionesSinDatos:
      'CicloHub no ha respondido: solo se muestran los identificadores de las estaciones.',
    sinTraslados: 'Todavía no has hecho ningún traslado.',
    nombreFichero: 'informe-transportista',
  },
  en: {
    titulo: 'Transporter report',
    transportista: 'Transporter',
    generadoEl: 'Generated on',
    resumen: 'Summary',
    concepto: 'Item',
    total: 'Total',
    estacionesInscritas: 'Stations I am registered at',
    bicisEnTransito: 'Bikes in transit',
    trasladosHechos: 'Transfers made',
    trasladosPorMes: 'Transfers per month',
    mes: 'Month',
    ninguna: 'None',
    direccion: 'Address',
    codigoPostal: 'Postcode',
    anclajes: 'Docks',
    huecosLibres: 'Free docks',
    si: 'Yes',
    no: 'No',
    estacionNoEncontrada: 'Removed or not found',
    estacionesSinDatos:
      'CicloHub did not respond: only the station identifiers are shown.',
    sinTraslados: 'You have not made any transfers yet.',
    nombreFichero: 'transporter-report',
  },
};
