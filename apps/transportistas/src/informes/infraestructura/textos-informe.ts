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
    sinTraslados: 'You have not made any transfers yet.',
    nombreFichero: 'transporter-report',
  },
};
