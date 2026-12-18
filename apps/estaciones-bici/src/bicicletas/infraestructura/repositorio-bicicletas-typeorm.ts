import { Repository } from 'typeorm';
import { Bicicleta } from '../dominio/bicicleta';
import { RepositorioBicicletas } from '../dominio/repositorio-bicicletas';
import { BicicletaPersistenciaMapper } from './bicicleta-persistencia.mapper';
import { BicicletaEntity } from './bicicleta.entity';

/** Repositorio de bicicletas en PostgreSQL. Lo crea la transacción. */
export class RepositorioBicicletasTypeorm extends RepositorioBicicletas {
  constructor(private readonly tabla: Repository<BicicletaEntity>) {
    super();
  }

  async save(bicicleta: Bicicleta): Promise<void> {
    await this.tabla.save(BicicletaPersistenciaMapper.aPersistencia(bicicleta));
  }

  async findById(id: string): Promise<Bicicleta | null> {
    const entity = await this.tabla.findOneBy({ id });
    return entity === null
      ? null
      : BicicletaPersistenciaMapper.aDominio(entity);
  }

  async findByGestor(gestorId: string): Promise<Bicicleta[]> {
    const entities = await this.tabla.findBy({ gestorId });
    return entities.map((entity) =>
      BicicletaPersistenciaMapper.aDominio(entity),
    );
  }

  async findByIdDeGestor(
    id: string,
    gestorId: string,
  ): Promise<Bicicleta | null> {
    const entity = await this.tabla.findOneBy({ id, gestorId });
    return entity === null
      ? null
      : BicicletaPersistenciaMapper.aDominio(entity);
  }

  /** SELECT ... FOR UPDATE: la fila queda bloqueada hasta el final. */
  async findByIdDeGestorParaModificar(
    id: string,
    gestorId: string,
  ): Promise<Bicicleta | null> {
    const entity = await this.tabla.findOne({
      where: { id, gestorId },
      lock: { mode: 'pessimistic_write' },
    });
    return entity === null
      ? null
      : BicicletaPersistenciaMapper.aDominio(entity);
  }

  async remove(id: string): Promise<boolean> {
    const { affected } = await this.tabla.delete({ id });
    return affected === 1;
  }
}
