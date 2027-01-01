import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository as RepositorioTypeorm } from 'typeorm';
import { Gestor } from '../dominio/gestor';
import { RepositorioGestores } from '../dominio/repositorio-gestores';
import { GestorEntity } from './gestor.entity';
import { GestorEntityMapper } from './gestor-entity.mapper';

/** Gestores en PostgreSQL, con TypeORM. */
@Injectable()
export class RepositorioGestoresTypeorm extends RepositorioGestores {
  constructor(
    @InjectRepository(GestorEntity)
    private readonly filas: RepositorioTypeorm<GestorEntity>,
  ) {
    super();
  }

  async save(gestor: Gestor): Promise<void> {
    await this.filas.save(GestorEntityMapper.aPersistencia(gestor));
  }

  async findById(id: string): Promise<Gestor | null> {
    const fila = await this.filas.findOneBy({ id });
    return fila ? GestorEntityMapper.aDominio(fila) : null;
  }

  async findByIdParaActualizar(id: string): Promise<Gestor | null> {
    const fila = await this.filas.findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    return fila ? GestorEntityMapper.aDominio(fila) : null;
  }

  async remove(id: string): Promise<boolean> {
    const resultado = await this.filas.delete({ id });
    return (resultado.affected ?? 0) > 0;
  }
}
