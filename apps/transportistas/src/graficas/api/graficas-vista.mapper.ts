import type { Idioma, TextosAplicacion } from '../../idioma';
import type { DatosGraficas } from '../dominio/datos-graficas';

const LOCALES: Readonly<Record<Idioma, string>> = {
  es: 'es-ES',
  en: 'en-GB',
};

export interface GraficasVista {
  readonly resumenTraslados: string;
  readonly resumenOcupacion: string;
  readonly datosJson: string;
}

function serializarDatos(datos: DatosGraficas): string {
  return JSON.stringify(datos)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** Prepara los resúmenes accesibles y los datos que lee Chart.js. */
export function prepararGraficasVista(
  datos: DatosGraficas,
  idioma: Idioma,
  textos: TextosAplicacion,
): GraficasVista {
  const formateadorMes = new Intl.DateTimeFormat(LOCALES[idioma], {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const etiquetaMes = (mes: string): string =>
    formateadorMes.format(new Date(`${mes}-01T00:00:00Z`));
  const resumenTraslados =
    datos.trasladosPorMes.length === 0
      ? textos.sinTraslados
      : datos.trasladosPorMes
          .map(({ mes, total }) => `${etiquetaMes(mes)}: ${total}`)
          .join('; ');
  const resumenOcupacion =
    datos.ocupacion === null
      ? ''
      : `${textos.bicicletasAncladas}: ${datos.ocupacion.bicicletas}. ` +
        `${textos.huecosLibresGrafica}: ${datos.ocupacion.huecosLibres}.`;
  return {
    resumenTraslados,
    resumenOcupacion,
    datosJson: serializarDatos(datos),
  };
}
