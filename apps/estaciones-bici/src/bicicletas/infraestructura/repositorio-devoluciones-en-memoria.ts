import { RepositorioEnMemoria } from '@app/shared';
import { Devolucion } from '../dominio/devolucion';
import { RepositorioDevoluciones } from '../dominio/repositorio-devoluciones';

/** Intentos de devolución en memoria, para las pruebas. */
export class RepositorioDevolucionesEnMemoria
  extends RepositorioEnMemoria<Devolucion>
  implements RepositorioDevoluciones
{
  async findByIdDeGestor(
    intentoId: string,
    gestorId: string,
  ): Promise<Devolucion | null> {
    const devolucion = await this.findById(intentoId);
    return devolucion?.gestorId === gestorId ? devolucion : null;
  }
}
