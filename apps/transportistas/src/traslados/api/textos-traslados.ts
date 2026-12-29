import type { Idioma } from '../../idioma';
import type { CodigoErrorTraslado } from '../dominio/errores/error-traslado';

/** Mensaje de cada error, en español e inglés, para mostrarlo en la vista. */
export const MENSAJES_ERROR_TRASLADO: Record<
  Idioma,
  Record<CodigoErrorTraslado, string>
> = {
  es: {
    NO_INSCRITO: 'No estás inscrito en esta estación.',
    BICI_NO_ENCONTRADA: 'Esa bici no existe.',
    BICI_NO_DISPONIBLE: 'Esa bici no está disponible en la estación.',
    BICI_NO_EN_TRANSITO: 'Esa bici no está entre tus bicis en tránsito.',
    ESTACION_NO_ENCONTRADA: 'Esa estación no existe.',
    ESTACION_LLENA: 'La estación está llena.',
    MISMA_ESTACION: 'Tienes que dejar la bici en otra estación.',
  },
  en: {
    NO_INSCRITO: 'You are not signed up for this station.',
    BICI_NO_ENCONTRADA: 'That bike does not exist.',
    BICI_NO_DISPONIBLE: 'That bike is not available at the station.',
    BICI_NO_EN_TRANSITO: 'That bike is not one of your bikes in transit.',
    ESTACION_NO_ENCONTRADA: 'That station does not exist.',
    ESTACION_LLENA: 'The station is full.',
    MISMA_ESTACION: 'You have to leave the bike at another station.',
  },
};
