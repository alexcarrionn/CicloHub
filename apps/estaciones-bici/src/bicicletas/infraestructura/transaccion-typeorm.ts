import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { EstacionEntity } from '../../estaciones/infraestructura/estacion.entity';
import { RepositorioEstacionesTypeorm } from '../../estaciones/infraestructura/repositorio-estaciones-typeorm';
import {
  RepositoriosTransaccion,
  Transaccion,
} from '../aplicacion/transaccion';
import { BicicletaEntity } from './bicicleta.entity';
import { PasoPorEstacionEntity } from './paso-por-estacion.entity';
import { RepositorioBicicletasTypeorm } from './repositorio-bicicletas-typeorm';
import { RepositorioHistorialBicicletasTypeorm } from './repositorio-historial-bicicletas-typeorm';

/** Transacción de PostgreSQL. TypeORM la confirma o la deshace al terminar. */
@Injectable()
export class TransaccionTypeorm extends Transaccion {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccion) => Promise<T>,
  ): Promise<T> {
    // Los repositorios salen de `manager`: con otros, guardarían por su cuenta
    return this.dataSource.transaction((manager) =>
      trabajo({
        bicicletas: new RepositorioBicicletasTypeorm(
          manager.getRepository(BicicletaEntity),
        ),
        estaciones: new RepositorioEstacionesTypeorm(
          manager.getRepository(EstacionEntity),
        ),
        historial: new RepositorioHistorialBicicletasTypeorm(
          manager.getRepository(PasoPorEstacionEntity),
        ),
      }),
    );
  }
}
