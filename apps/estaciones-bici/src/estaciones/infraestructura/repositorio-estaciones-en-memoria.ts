import { RepositorioEnMemoria } from '@app/shared';
import { Estacion } from '../dominio/estacion';
import { RepositorioEstaciones } from '../dominio/repositorio-estaciones';

/**
 * Repositorio en memoria, para las pruebas y hasta que esté la base de datos.
 * Después se sustituye en el módulo por el de TypeORM.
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
}
