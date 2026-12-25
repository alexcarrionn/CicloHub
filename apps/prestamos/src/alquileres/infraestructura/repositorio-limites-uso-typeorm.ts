import { Repository } from 'typeorm';
import { LimitesUso } from '../dominio/limites-uso';
import { RepositorioLimitesUso } from '../dominio/repositorio-limites-uso';
import { LimitesUsoEntity } from './limites-uso.entity';
import { LimitesUsoPersistenciaMapper } from './limites-uso-persistencia.mapper';

/** Lee los límites locales de un gestor sin consultar el servicio usuarios. */
export class RepositorioLimitesUsoTypeorm extends RepositorioLimitesUso {
  constructor(private readonly tabla: Repository<LimitesUsoEntity>) {
    super();
  }

  async findByGestor(gestorId: string): Promise<LimitesUso | null> {
    const fila = await this.tabla.findOneBy({ gestorId });
    return fila === null ? null : LimitesUsoPersistenciaMapper.aDominio(fila);
  }
}
