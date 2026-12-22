import {
  jsonEvent,
  JSONEventData,
  JSONEventType,
} from '@kurrent/kurrentdb-client';
import {
  EventoIncidencia,
  IncidenciaCreadaEvent,
} from '../dominio/eventos/incidencia-creada.event';

/** Prefijo de los streams de incidencias: uno por agregado. */
export const PREFIJO_STREAM_INCIDENCIA = 'incidencia-';

/** Nombre del stream de una incidencia en KurrentDB. */
export function streamDeIncidencia(id: string): string {
  return `${PREFIJO_STREAM_INCIDENCIA}${id}`;
}

/** Tipos de evento tal como se guardan en KurrentDB. */
export const TIPOS_EVENTO_INCIDENCIA = {
  INCIDENCIA_CREADA: 'IncidenciaCreada',
} as const;

/**
 * Cómo se guarda `IncidenciaCreada` en KurrentDB: JSON plano, con la fecha
 * en ISO. Lleva el `gestorId` dentro para poder filtrar por gestor.
 *
 * Es `type` y no `interface` porque el cliente de KurrentDB exige que los
 * datos encajen en su tipo JSON genérico (un objeto con claves de texto).
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- ver el comentario de arriba
export type DatosIncidenciaCreada = {
  incidenciaId: string;
  gestorId: string;
  bicicletaId: string;
  estacionId: string;
  usuarioId: string;
  descripcion: string;
  creadaEn: string;
};

/** `IncidenciaCreada` tal como se guarda en KurrentDB. */
export type IncidenciaCreadaGuardada = JSONEventType<
  typeof TIPOS_EVENTO_INCIDENCIA.INCIDENCIA_CREADA,
  DatosIncidenciaCreada
>;

/**
 * Convierte entre los eventos del dominio y los eventos guardados en
 * KurrentDB. El dominio no sabe nada de KurrentDB, como un agregado de JPA no
 * debería saber nada de SQL.
 */
export class EventosIncidenciaMapper {
  static aPersistencia(
    evento: EventoIncidencia,
  ): JSONEventData<IncidenciaCreadaGuardada> {
    return jsonEvent<IncidenciaCreadaGuardada>({
      type: TIPOS_EVENTO_INCIDENCIA.INCIDENCIA_CREADA,
      data: {
        incidenciaId: evento.incidenciaId,
        gestorId: evento.gestorId,
        bicicletaId: evento.bicicletaId,
        estacionId: evento.estacionId,
        usuarioId: evento.usuarioId,
        descripcion: evento.descripcion,
        creadaEn: evento.occurredOn.toISOString(),
      },
    });
  }

  /**
   * Un tipo desconocido significa que el stream tiene eventos de una versión
   * más nueva del servicio: es un fallo inesperado, no de negocio.
   */
  static aDominio(tipo: string, datos: unknown): EventoIncidencia {
    if (tipo !== TIPOS_EVENTO_INCIDENCIA.INCIDENCIA_CREADA) {
      throw new Error(`Tipo de evento de incidencia desconocido: ${tipo}`);
    }
    const creada = datos as DatosIncidenciaCreada;
    return new IncidenciaCreadaEvent(
      creada.incidenciaId,
      creada.gestorId,
      creada.bicicletaId,
      creada.estacionId,
      creada.usuarioId,
      creada.descripcion,
      new Date(creada.creadaEn),
    );
  }
}
