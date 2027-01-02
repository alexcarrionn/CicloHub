import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { TransaccionEstaciones } from '../aplicacion/transaccion-estaciones';
import { RepositorioEstaciones } from '../dominio/repositorio-estaciones';
import { EstacionEntity } from './estacion.entity';
import { RepositorioEstacionesTypeorm } from './repositorio-estaciones-typeorm';

/** Transacción de PostgreSQL. TypeORM la confirma o la deshace al terminar. */
@Injectable()
export class TransaccionEstacionesTypeorm extends TransaccionEstaciones {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  ejecutar<T>(
    trabajo: (estaciones: RepositorioEstaciones) => Promise<T>,
  ): Promise<T> {
    return this.dataSource.transaction((manager) =>
      trabajo(
        new RepositorioEstacionesTypeorm(manager.getRepository(EstacionEntity)),
      ),
    );
  }
}
