import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PlanGestor } from '../dominio/plan-gestor';
import { RepositorioPlanes } from '../dominio/repositorio-planes';
import { PlanGestorEntity } from './plan-gestor.entity';

/** Planes de los gestores en PostgreSQL. */
@Injectable()
export class RepositorioPlanesTypeorm extends RepositorioPlanes {
  constructor(
    @InjectRepository(PlanGestorEntity)
    private readonly tabla: Repository<PlanGestorEntity>,
  ) {
    super();
  }

  async guardar(gestorId: string, plan: PlanGestor): Promise<void> {
    await this.tabla.upsert({ gestorId, plan }, ['gestorId']);
  }

  async buscar(gestorId: string): Promise<PlanGestor | null> {
    const fila = await this.tabla.findOneBy({ gestorId });
    return fila?.plan ?? null;
  }
}
