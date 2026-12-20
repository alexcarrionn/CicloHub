import { Inject, Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { ConsultaEstacionesCercanas } from '../aplicacion/consulta-estaciones-cercanas';
import { Estacion } from '../dominio/estacion';
import { RepositorioEstaciones } from '../dominio/repositorio-estaciones';
import { AnclajeEntity } from './anclaje.entity';
import { EstacionPersistenciaMapper } from './estacion-persistencia.mapper';
import { EstacionEntity } from './estacion.entity';

export const INVALIDAR_CATALOGO_ESTACIONES_DIFERIDO = Symbol(
  'INVALIDAR_CATALOGO_ESTACIONES_DIFERIDO',
);

/** Repositorio de estaciones en PostgreSQL. Guarda y lee también sus anclajes. */
@Injectable()
export class RepositorioEstacionesTypeorm extends RepositorioEstaciones {
  constructor(
    @InjectRepository(EstacionEntity)
    private readonly tabla: Repository<EstacionEntity>,
    @Optional()
    private readonly consultaCercanas?: ConsultaEstacionesCercanas,
    @Optional()
    @Inject(INVALIDAR_CATALOGO_ESTACIONES_DIFERIDO)
    private readonly diferirInvalidacion?: (gestorId: string) => void,
  ) {
    super();
  }

  async save(estacion: Estacion): Promise<void> {
    await this.tabla.save(EstacionPersistenciaMapper.aPersistencia(estacion));
    await this.invalidarCatalogo(estacion.gestorId);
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

  async remove(id: string): Promise<boolean> {
    const resultado = await this.tabla.manager.transaction(async (manager) => {
      const estacion = await manager.findOneBy(EstacionEntity, { id });
      await manager.delete(AnclajeEntity, { estacion: { id } });
      const { affected } = await manager.delete(EstacionEntity, { id });
      return { eliminada: affected === 1, gestorId: estacion?.gestorId };
    });
    if (resultado.eliminada && resultado.gestorId !== undefined) {
      await this.invalidarCatalogo(resultado.gestorId);
    }
    return resultado.eliminada;
  }

  private async invalidarCatalogo(gestorId: string): Promise<void> {
    if (this.diferirInvalidacion !== undefined) {
      this.diferirInvalidacion(gestorId);
      return;
    }
    await this.consultaCercanas?.invalidarCatalogo(gestorId);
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
