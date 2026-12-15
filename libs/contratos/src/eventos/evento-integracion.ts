import { randomUUID } from 'node:crypto';
import { NombreEventoIntegracion } from './eventos-integracion';

/**
 * Sobre común de todos los eventos de integración. Es un objeto plano que
 * viaja como JSON por Kafka; los datos propios del evento van en `datos`.
 *
 * - `idEvento` permite a los consumidores descartar un evento que ya han
 *   procesado (el bus entrega al menos una vez, así que puede repetirse).
 * - `version` es la versión del formato de `datos`: si cambia de forma
 *   incompatible, se sube y se avisa a los servicios que lo consumen.
 */
export interface EventoIntegracion<T> {
  readonly idEvento: string;
  readonly tipo: NombreEventoIntegracion;
  /** Fecha en formato ISO. */
  readonly ocurridoEn: string;
  readonly version: number;
  readonly datos: T;
}

export interface NuevoEventoIntegracion<T> {
  tipo: NombreEventoIntegracion;
  datos: T;
  /** Por defecto, el instante actual. */
  ocurridoEn?: Date;
  /** Por defecto, 1. */
  version?: number;
}

/** Crea el sobre de un evento de integración con un id nuevo. */
export function crearEventoIntegracion<T>({
  tipo,
  datos,
  ocurridoEn = new Date(),
  version = 1,
}: NuevoEventoIntegracion<T>): EventoIntegracion<T> {
  return {
    idEvento: randomUUID(),
    tipo,
    ocurridoEn: ocurridoEn.toISOString(),
    version,
    datos,
  };
}
