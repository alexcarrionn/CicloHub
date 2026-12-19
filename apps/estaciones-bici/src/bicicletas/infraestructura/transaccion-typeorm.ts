import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConsultaEstacionesCercanas } from '../../estaciones/aplicacion/consulta-estaciones-cercanas';
import { EstacionEntity } from '../../estaciones/infraestructura/estacion.entity';
import { RepositorioEstacionesTypeorm } from '../../estaciones/infraestructura/repositorio-estaciones-typeorm';
import {
  RepositoriosTransaccion,
  Transaccion,
} from '../aplicacion/transaccion';
import { BicicletaEntity } from './bicicleta.entity';
import { RepositorioBicicletasTypeorm } from './repositorio-bicicletas-typeorm';

/** Transacción de PostgreSQL. TypeORM la confirma o la deshace al terminar. */
@Injectable()
export class TransaccionTypeorm extends Transaccion {
  constructor(
    private readonly dataSource: DataSource,
    private readonly consultaCercanas: ConsultaEstacionesCercanas,
  ) {
    super();
  }

  async ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccion) => Promise<T>,
  ): Promise<T> {
    // Los repositorios salen de `manager`: con otros, guardarían por su cuenta
    const gestoresParaInvalidar = new Set<string>();
    const resultado = await this.dataSource.transaction((manager) =>
      trabajo({
        bicicletas: new RepositorioBicicletasTypeorm(
          manager.getRepository(BicicletaEntity),
        ),
        estaciones: new RepositorioEstacionesTypeorm(
          manager.getRepository(EstacionEntity),
          undefined,
          (gestorId) => {
            gestoresParaInvalidar.add(gestorId);
          },
        ),
      }),
    );
    await Promise.all(
      [...gestoresParaInvalidar].map((gestorId) =>
        this.consultaCercanas.invalidarCatalogo(gestorId),
      ),
    );
    return resultado;
  }
}
