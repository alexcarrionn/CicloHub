import { Either, left, right, UniqueEntityID } from '@app/shared';
import { Injectable } from '@nestjs/common';
import {
  FORWARDS,
  KurrentDBClient,
  NO_STREAM,
  START,
  StreamNotFoundError,
  WrongExpectedVersionError,
} from '@kurrent/kurrentdb-client';
import { IncidenciaYaRegistradaError } from '../dominio/errores/incidencia-ya-registrada.error';
import { EventoIncidencia } from '../dominio/eventos/incidencia-creada.event';
import { Incidencia } from '../dominio/incidencia';
import { RepositorioIncidencias } from '../dominio/repositorio-incidencias';
import {
  EventosIncidenciaMapper,
  streamDeIncidencia,
} from './eventos-incidencia.mapper';

/**
 * Almacén de eventos de incidencias en KurrentDB: un stream por incidencia
 * (`incidencia-{id}`) al que solo se añaden eventos.
 */
@Injectable()
export class RepositorioIncidenciasKurrentDb extends RepositorioIncidencias {
  constructor(private readonly cliente: KurrentDBClient) {
    super();
  }

  /**
   * Concurrencia optimista: se dice a KurrentDB en qué versión debe estar el
   * stream (`NO_STREAM` si la incidencia es nueva). Si no coincide, rechaza
   * la escritura con `WrongExpectedVersionError` y no guarda nada.
   */
  async guardar(
    incidencia: Incidencia,
  ): Promise<Either<IncidenciaYaRegistradaError, void>> {
    const nueva = incidencia.version === 0;
    try {
      await this.cliente.appendToStream(
        streamDeIncidencia(incidencia.id.value),
        incidencia
          .cambiosPendientes()
          .map((evento) => EventosIncidenciaMapper.aPersistencia(evento)),
        // Las revisiones de KurrentDB empiezan en 0: con 1 evento guardado,
        // la revisión del stream es 0.
        { streamState: nueva ? NO_STREAM : BigInt(incidencia.version - 1) },
      );
    } catch (error) {
      if (nueva && error instanceof WrongExpectedVersionError) {
        return left(IncidenciaYaRegistradaError.create());
      }
      throw error;
    }
    incidencia.marcarCambiosGuardados();
    return right(undefined);
  }

  async buscarPorId(id: string): Promise<Incidencia | null> {
    const historial: EventoIncidencia[] = [];
    try {
      const eventos = this.cliente.readStream(streamDeIncidencia(id), {
        direction: FORWARDS,
        fromRevision: START,
      });
      // El cliente de KurrentDB devuelve un iterable asíncrono: se recorre con
      // `for await`, la forma que indica su documentación.
      // eslint-disable-next-line no-restricted-syntax -- no hay alternativa con métodos de array para un iterable asíncrono
      for await (const { event } of eventos) {
        if (event) {
          historial.push(
            EventosIncidenciaMapper.aDominio(event.type, event.data),
          );
        }
      }
    } catch (error) {
      // Un stream que no existe es una incidencia que no existe, no un fallo.
      if (error instanceof StreamNotFoundError) {
        return null;
      }
      throw error;
    }
    return Incidencia.rehidratar(UniqueEntityID.create(id), historial);
  }
}
