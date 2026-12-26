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

  async guardarSiNoExiste(
    gestorId: string,
    limites: LimitesUso,
  ): Promise<void> {
    const fila = LimitesUsoPersistenciaMapper.aPersistencia(gestorId, limites);
    await this.tabla.query(
      `INSERT INTO "limites_uso" ("gestor_id", "limite_diario_minutos", "limite_semanal_minutos")
       VALUES ($1, $2, $3)
       ON CONFLICT ("gestor_id") DO NOTHING`,
      [fila.gestorId, fila.limiteDiarioMinutos, fila.limiteSemanalMinutos],
    );
  }

  async guardar(gestorId: string, limites: LimitesUso): Promise<void> {
    await this.tabla.save(
      LimitesUsoPersistenciaMapper.aPersistencia(gestorId, limites),
    );
  }
}
