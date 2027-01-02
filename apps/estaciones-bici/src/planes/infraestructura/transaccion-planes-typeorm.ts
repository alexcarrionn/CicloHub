import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { EventoProcesadoEntity } from '../../bicicletas/infraestructura/evento-procesado.entity';
import { RepositorioEventosProcesadosTypeorm } from '../../bicicletas/infraestructura/repositorio-eventos-procesados-typeorm';
import {
  RepositoriosPlanes,
  TransaccionPlanes,
} from '../aplicacion/transaccion-planes';
import { PlanGestorEntity } from './plan-gestor.entity';
import { RepositorioPlanesTypeorm } from './repositorio-planes-typeorm';

/** Transacción de PostgreSQL. TypeORM la confirma o la deshace al terminar. */
@Injectable()
export class TransaccionPlanesTypeorm extends TransaccionPlanes {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  ejecutar<T>(
    trabajo: (repositorios: RepositoriosPlanes) => Promise<T>,
  ): Promise<T> {
    return this.dataSource.transaction((manager) =>
      trabajo({
        planes: new RepositorioPlanesTypeorm(
          manager.getRepository(PlanGestorEntity),
        ),
        eventosProcesados: new RepositorioEventosProcesadosTypeorm(
          manager.getRepository(EventoProcesadoEntity),
        ),
      }),
    );
  }
}
