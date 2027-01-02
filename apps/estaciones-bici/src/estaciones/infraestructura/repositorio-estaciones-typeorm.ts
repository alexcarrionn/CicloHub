import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { Estacion } from '../dominio/estacion';
import { RepositorioEstaciones } from '../dominio/repositorio-estaciones';
import { AnclajeEntity } from './anclaje.entity';
import { EstacionPersistenciaMapper } from './estacion-persistencia.mapper';
import { EstacionEntity } from './estacion.entity';

/** Repositorio de estaciones en PostgreSQL. Guarda y lee también sus anclajes. */
@Injectable()
export class RepositorioEstacionesTypeorm extends RepositorioEstaciones {
  constructor(
    @InjectRepository(EstacionEntity)
    private readonly tabla: Repository<EstacionEntity>,
  ) {
    super();
  }

  async save(estacion: Estacion): Promise<void> {
    await this.tabla.save(EstacionPersistenciaMapper.aPersistencia(estacion));
  }

  findById(id: string): Promise<Estacion | null> {
    return this.buscar({ id });
  }

  async findByGestor(gestorId: string): Promise<Estacion[]> {
    const entities = await this.tabla.find({
      where: { gestorId },
      relations: { anclajes: true },
    });
    return entities.map((entity) =>
      EstacionPersistenciaMapper.aDominio(entity),
    );
  }

  async findByGestorParaDarDeAlta(gestorId: string): Promise<Estacion[]> {
    // FOR UPDATE no sirve: la estación nueva todavía no tiene fila. Este
    // bloqueo va por gestor y PostgreSQL lo suelta al acabar la transacción.
    await this.tabla.query(
      'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
      [`alta-estacion:${gestorId}`],
    );
    return this.findByGestor(gestorId);
  }

  findByIdDeGestor(id: string, gestorId: string): Promise<Estacion | null> {
    return this.buscar({ id, gestorId });
  }

  async findByIdDeGestorParaModificar(
    id: string,
    gestorId: string,
  ): Promise<Estacion | null> {
    // SELECT ... FOR UPDATE. Va en una consulta aparte porque PostgreSQL no
    // deja bloquear junto con los anclajes, que se leen con un LEFT JOIN.
    await this.tabla.findOne({
      where: { id, gestorId },
      lock: { mode: 'pessimistic_write' },
    });
    return this.buscar({ id, gestorId });
  }

  async findByBicicletaParaModificar(
    bicicletaId: string,
    gestorId: string,
  ): Promise<Estacion | null> {
    // Primero qué estación tiene la bici, y luego se lee bloqueada como las demás
    const conLaBici = await this.tabla.findOne({
      select: { id: true },
      where: { gestorId, anclajes: { bicicletaId } },
    });
    return conLaBici === null
      ? null
      : this.findByIdDeGestorParaModificar(conLaBici.id, gestorId);
  }

  remove(id: string): Promise<boolean> {
    return this.tabla.manager.transaction(async (manager) => {
      await manager.delete(AnclajeEntity, { estacion: { id } });
      const { affected } = await manager.delete(EstacionEntity, { id });
      return affected === 1;
    });
  }

  private async buscar(
    where: FindOptionsWhere<EstacionEntity>,
  ): Promise<Estacion | null> {
    const entity = await this.tabla.findOne({
      where,
      relations: { anclajes: true },
    });
    return entity === null ? null : EstacionPersistenciaMapper.aDominio(entity);
  }
}
