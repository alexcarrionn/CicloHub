import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EstadoBici } from '../../bicicletas/dominio/estado-bici';
import { BicicletaEntity } from '../../bicicletas/infraestructura/bicicleta.entity';
import { ConsultaEstadosBicicletasAnclajes } from '../aplicacion/consulta-estados-bicicletas-anclajes';

/** Consulta en lote estados de bicicletas sin salir del tenant autenticado. */
@Injectable()
export class ConsultaEstadosBicicletasAnclajesTypeorm extends ConsultaEstadosBicicletasAnclajes {
  constructor(
    @InjectRepository(BicicletaEntity)
    private readonly bicicletas: Repository<BicicletaEntity>,
  ) {
    super();
  }

  async buscarPorGestor(
    gestorId: string,
    bicicletaIds: readonly string[],
  ): Promise<ReadonlyMap<string, EstadoBici>> {
    if (bicicletaIds.length === 0) {
      return new Map();
    }

    const filas = await this.bicicletas
      .createQueryBuilder('bicicleta')
      .select(['bicicleta.id', 'bicicleta.estado'])
      .where('bicicleta.gestorId = :gestorId', { gestorId })
      .andWhere('bicicleta.id IN (:...bicicletaIds)', {
        bicicletaIds: [...new Set(bicicletaIds)],
      })
      .getMany();

    return new Map(filas.map(({ id, estado }) => [id, estado]));
  }
}
