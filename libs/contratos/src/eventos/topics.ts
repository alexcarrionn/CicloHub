import { NombreServicio, SERVICIOS } from '../servicios';

/**
 * Topic de Kafka en el que publica sus eventos de integración un servicio.
 * Hay uno por servicio; el tipo de cada evento va en la cabecera
 * `CABECERA_TIPO_EVENTO`.
 */
export function topicServicio(servicio: NombreServicio): string {
  return `${servicio}.eventos`;
}

export const TOPICS = {
  USUARIOS: topicServicio(SERVICIOS.USUARIOS),
  ESTACIONES_BICI: topicServicio(SERVICIOS.ESTACIONES_BICI),
  PRESTAMOS: topicServicio(SERVICIOS.PRESTAMOS),
  INCIDENCIAS: topicServicio(SERVICIOS.INCIDENCIAS),
} as const;

export type NombreTopic = (typeof TOPICS)[keyof typeof TOPICS];

/**
 * Topic de mensajes fallidos (*dead letter queue*) de un topic: donde acaban
 * los mensajes que un consumidor no ha podido procesar tras agotar los
 * reintentos, para no bloquear la partición.
 */
export function topicDlq(topic: NombreTopic): string {
  return `${topic}.dlq`;
}

/** Cabecera del mensaje de Kafka que lleva el nombre del evento. */
export const CABECERA_TIPO_EVENTO = 'tipo';
