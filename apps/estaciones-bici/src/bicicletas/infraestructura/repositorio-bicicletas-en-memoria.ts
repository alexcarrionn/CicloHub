import { RepositorioEnMemoria } from '@app/shared';
import { RepositorioBicicletas } from '../dominio/repositorio-bicicletas';
import { Bicicleta } from '../dominio/bicicleta';

/**
 * Repositorio en memoria, para las pruebas. La aplicación usa el de TypeORM.
 */
export class RepositorioBicicletasEnMemoria
  extends RepositorioEnMemoria<Bicicleta>
  implements RepositorioBicicletas
{
  findByGestor(gestorId: string): Promise<Bicicleta[]> {
    return Promise.resolve(
      this.todas().filter((bicicleta) => bicicleta.gestorId === gestorId),
    );
  }

  /** En memoria no hay nada que bloquear. */
  findByGestorParaDarDeAlta(gestorId: string): Promise<Bicicleta[]> {
    return this.findByGestor(gestorId);
  }

  findByIdDeGestor(id: string, gestorId: string): Promise<Bicicleta | null> {
    return Promise.resolve(
      this.todas().find(
        (bicicleta) =>
          bicicleta.id.value === id && bicicleta.gestorId === gestorId,
      ) ?? null,
    );
  }

  /** En memoria no hay nada que bloquear. */
  findByIdDeGestorParaModificar(
    id: string,
    gestorId: string,
  ): Promise<Bicicleta | null> {
    return this.findByIdDeGestor(id, gestorId);
  }
}
