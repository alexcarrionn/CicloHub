import { Repository } from 'typeorm';
import { PasoPorEstacion } from '../dominio/paso-por-estacion';
import { RepositorioHistorialBicicletas } from '../dominio/repositorio-historial-bicicletas';
import { PasoPorEstacionPersistenciaMapper as Mapper } from './paso-por-estacion-persistencia.mapper';
import { PasoPorEstacionEntity } from './paso-por-estacion.entity';

/** Histórico de las bicis en PostgreSQL. Lo crea la transacción. */
export class RepositorioHistorialBicicletasTypeorm extends RepositorioHistorialBicicletas {
  constructor(private readonly tabla: Repository<PasoPorEstacionEntity>) {
    super();
  }

  async save(paso: PasoPorEstacion): Promise<void> {
    await this.tabla.save(Mapper.aPersistencia(paso));
  }

  async findById(id: string): Promise<PasoPorEstacion | null> {
    const entity = await this.tabla.findOneBy({ id });
    return entity === null ? null : Mapper.aDominio(entity);
  }

  async findByBicicleta(
    bicicletaId: string,
    gestorId: string,
  ): Promise<PasoPorEstacion[]> {
    const entities = await this.tabla.find({
      where: { bicicletaId, gestorId },
      order: { llegadaEn: 'ASC' },
    });
    return entities.map((entity) => Mapper.aDominio(entity));
  }

  async remove(id: string): Promise<boolean> {
    const { affected } = await this.tabla.delete({ id });
    return affected === 1;
  }
}
