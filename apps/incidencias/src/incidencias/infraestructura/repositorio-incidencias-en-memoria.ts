import { Either, left, right, UniqueEntityID } from '@app/shared';
import { IncidenciaYaRegistradaError } from '../dominio/errores/incidencia-ya-registrada.error';
import { EventoIncidencia } from '../dominio/eventos/incidencia-creada.event';
import { Incidencia } from '../dominio/incidencia';
import { RepositorioIncidencias } from '../dominio/repositorio-incidencias';

/**
 * Almacén de eventos en memoria, para las pruebas: un `Map` de id de
 * incidencia a su lista de eventos, igual que los streams de KurrentDB.
 */
export class RepositorioIncidenciasEnMemoria extends RepositorioIncidencias {
  private readonly streams = new Map<string, EventoIncidencia[]>();

  guardar(
    incidencia: Incidencia,
  ): Promise<Either<IncidenciaYaRegistradaError, void>> {
    const stream = this.streams.get(incidencia.id.value) ?? [];
    if (stream.length !== incidencia.version) {
      if (incidencia.version === 0) {
        return Promise.resolve(left(IncidenciaYaRegistradaError.create()));
      }
      return Promise.reject(
        new Error(
          `Conflicto de versión en la incidencia ${incidencia.id.value}`,
        ),
      );
    }
    this.streams.set(incidencia.id.value, [
      ...stream,
      ...incidencia.cambiosPendientes(),
    ]);
    incidencia.marcarCambiosGuardados();
    return Promise.resolve(right(undefined));
  }

  buscarPorId(id: string): Promise<Incidencia | null> {
    const stream = this.streams.get(id);
    return Promise.resolve(
      stream ? Incidencia.rehidratar(UniqueEntityID.create(id), stream) : null,
    );
  }

  /** Todos los eventos guardados, en orden: para las pruebas. */
  todosLosEventos(): EventoIncidencia[] {
    return [...this.streams.values()].flat();
  }
}
