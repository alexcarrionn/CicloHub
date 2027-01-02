import { RepositorioEnMemoria } from '@app/shared';
import { Estacion } from '../dominio/estacion';
import { RepositorioEstaciones } from '../dominio/repositorio-estaciones';

/**
 * Repositorio en memoria, para las pruebas. La aplicación usa el de TypeORM.
 */
export class RepositorioEstacionesEnMemoria
  extends RepositorioEnMemoria<Estacion>
  implements RepositorioEstaciones
{
  findByGestor(gestorId: string): Promise<Estacion[]> {
    return Promise.resolve(
      this.todas().filter((estacion) => estacion.gestorId === gestorId),
    );
  }

  /** En memoria no hay nada que bloquear. */
  findByGestorParaDarDeAlta(gestorId: string): Promise<Estacion[]> {
    return this.findByGestor(gestorId);
  }

  findByIdDeGestor(id: string, gestorId: string): Promise<Estacion | null> {
    return Promise.resolve(
      this.todas().find(
        (estacion) =>
          estacion.id.value === id && estacion.gestorId === gestorId,
      ) ?? null,
    );
  }

  /** En memoria no hay nada que bloquear. */
  findByIdDeGestorParaModificar(
    id: string,
    gestorId: string,
  ): Promise<Estacion | null> {
    return this.findByIdDeGestor(id, gestorId);
  }

  findByBicicletaParaModificar(
    bicicletaId: string,
    gestorId: string,
  ): Promise<Estacion | null> {
    return Promise.resolve(
      this.todas().find(
        (estacion) =>
          estacion.gestorId === gestorId &&
          estacion.anclajes.some((a) => a.bicicletaId === bicicletaId),
      ) ?? null,
    );
  }
}
