import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { validate as esUuid } from 'uuid';
import { Codigo } from '../dominio/codigo';
import { CodigoActivacion } from '../dominio/codigo-activacion';
import { RepositorioCodigosActivacion } from '../dominio/repositorio-codigos-activacion';
import { CodigoActivacionEntity } from './codigo-activacion.entity';
import { CodigoActivacionPersistenciaMapper as Mapper } from './codigo-activacion-persistencia.mapper';

/**
 * Repositorio de códigos de activación en PostgreSQL con TypeORM.
 *
 * Los ids son columnas `uuid`: un id que no es un UUID no puede existir, así
 * que se responde `null` (o `false`) sin preguntar a la base de datos, que
 * daría un error de sintaxis.
 */
@Injectable()
export class RepositorioCodigosActivacionTypeorm extends RepositorioCodigosActivacion {
  constructor(
    @InjectRepository(CodigoActivacionEntity)
    private readonly filas: Repository<CodigoActivacionEntity>,
  ) {
    super();
  }

  async save(codigo: CodigoActivacion): Promise<void> {
    await this.filas.save(Mapper.aPersistencia(codigo));
  }

  async findById(id: string): Promise<CodigoActivacion | null> {
    if (!esUuid(id)) {
      return null;
    }
    return this.aDominio(await this.filas.findOneBy({ id }));
  }

  async findByIdDeGestor(
    id: string,
    gestorId: string,
  ): Promise<CodigoActivacion | null> {
    if (!esUuid(id) || !esUuid(gestorId)) {
      return null;
    }
    return this.aDominio(await this.filas.findOneBy({ id, gestorId }));
  }

  existeCodigo(codigo: Codigo): Promise<boolean> {
    return this.filas.existsBy({ codigo: codigo.valor });
  }

  async findByCodigo(codigo: Codigo): Promise<CodigoActivacion | null> {
    return this.aDominio(await this.filas.findOneBy({ codigo: codigo.valor }));
  }

  /** SELECT ... FOR UPDATE: la fila queda bloqueada hasta el final. */
  async findByCodigoParaModificar(
    codigo: Codigo,
  ): Promise<CodigoActivacion | null> {
    return this.aDominio(
      await this.filas.findOne({
        where: { codigo: codigo.valor },
        lock: { mode: 'pessimistic_write' },
      }),
    );
  }

  async remove(id: string): Promise<boolean> {
    if (!esUuid(id)) {
      return false;
    }
    const resultado = await this.filas.delete({ id });
    return (resultado.affected ?? 0) > 0;
  }

  private aDominio(
    fila: CodigoActivacionEntity | null,
  ): CodigoActivacion | null {
    return fila === null ? null : Mapper.aDominio(fila);
  }
}
