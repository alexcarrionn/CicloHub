export type Idioma = 'es' | 'en';

export interface TextosAplicacion {
  nombreAplicacion: string;
  tituloPagina: string;
  descripcionInicio: string;
  etiquetaSelectorIdioma: string;
  opcionEspanol: string;
  opcionIngles: string;
  textoPie: string;
}

export const TEXTOS: Readonly<Record<Idioma, TextosAplicacion>> = {
  es: {
    nombreAplicacion: 'Transportistas',
    tituloPagina: 'Aplicación de transportistas',
    descripcionInicio: 'Base de la aplicación MVC para transportistas.',
    etiquetaSelectorIdioma: 'Idioma',
    opcionEspanol: 'Español',
    opcionIngles: 'English',
    textoPie: 'CicloHub · Aplicación de transportistas',
  },
  en: {
    nombreAplicacion: 'Transportistas',
    tituloPagina: 'Transportistas application',
    descripcionInicio: 'MVC application foundation for transporters.',
    etiquetaSelectorIdioma: 'Language',
    opcionEspanol: 'Español',
    opcionIngles: 'English',
    textoPie: 'CicloHub · Transportistas application',
  },
};

export function resolverIdioma(
  idiomaSolicitado: unknown,
  idiomasAceptados: string | string[] | false,
): Idioma {
  if (idiomaSolicitado === 'es' || idiomaSolicitado === 'en') {
    return idiomaSolicitado;
  }

  const idiomasDelNavegador = Array.isArray(idiomasAceptados)
    ? idiomasAceptados
    : [idiomasAceptados];

  return idiomasDelNavegador.includes('en') ? 'en' : 'es';
}
