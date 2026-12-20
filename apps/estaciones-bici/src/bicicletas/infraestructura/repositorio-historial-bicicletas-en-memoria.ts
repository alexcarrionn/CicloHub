import { RepositorioEnMemoria } from '@app/shared';
import { PasoPorEstacion } from '../dominio/paso-por-estacion';
import { RepositorioHistorialBicicletas } from '../dominio/repositorio-historial-bicicletas';

/** Histórico en memoria, para las pruebas. La aplicación usa el de TypeORM. */
export class RepositorioHistorialBicicletasEnMemoria
  extends RepositorioEnMemoria<PasoPorEstacion>
  implements RepositorioHistorialBicicletas
{
  findByBicicleta(
    bicicletaId: string,
    gestorId: string,
  ): Promise<PasoPorEstacion[]> {
    return Promise.resolve(
      this.todas()
        .filter(
          (paso) =>
            paso.bicicletaId === bicicletaId && paso.gestorId === gestorId,
        )
        .sort((a, b) => a.llegadaEn.getTime() - b.llegadaEn.getTime()),
    );
  }
}
