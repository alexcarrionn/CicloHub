import { RepositorioEnMemoria } from '@app/shared';
import { Codigo } from '../dominio/codigo';
import { CodigoActivacion } from '../dominio/codigo-activacion';
import { RepositorioCodigosActivacion } from '../dominio/repositorio-codigos-activacion';

/**
 * Repositorio en memoria, para las pruebas y hasta que esté PostgreSQL
 * (E3-139). Después se sustituye en el módulo por el de TypeORM.
 */
export class RepositorioCodigosActivacionEnMemoria
  extends RepositorioEnMemoria<CodigoActivacion>
  implements RepositorioCodigosActivacion
{
  findByIdDeGestor(
    id: string,
    gestorId: string,
  ): Promise<CodigoActivacion | null> {
    return Promise.resolve(
      this.todas().find(
        (guardado) =>
          guardado.id.value === id && guardado.gestorId === gestorId,
      ) ?? null,
    );
  }

  existeCodigo(codigo: Codigo): Promise<boolean> {
    return Promise.resolve(
      this.todas().some((guardado) => guardado.codigo.equals(codigo)),
    );
  }

  findByCodigo(codigo: Codigo): Promise<CodigoActivacion | null> {
    return Promise.resolve(
      this.todas().find((guardado) => guardado.codigo.equals(codigo)) ?? null,
    );
  }
}
