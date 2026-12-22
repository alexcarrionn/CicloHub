import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConsultaEstacionesCercanas } from '../aplicacion/consulta-estaciones-cercanas';
import { TransaccionEstaciones } from '../aplicacion/transaccion-estaciones';
import { RepositorioEstaciones } from '../dominio/repositorio-estaciones';
import { EstacionEntity } from './estacion.entity';
import { RepositorioEstacionesTypeorm } from './repositorio-estaciones-typeorm';

/** Transacción de PostgreSQL. TypeORM la confirma o la deshace al terminar. */
@Injectable()
export class TransaccionEstacionesTypeorm extends TransaccionEstaciones {
  constructor(
    private readonly dataSource: DataSource,
    private readonly consultaCercanas: ConsultaEstacionesCercanas,
  ) {
    super();
  }

  async ejecutar<T>(
    trabajo: (estaciones: RepositorioEstaciones) => Promise<T>,
  ): Promise<T> {
    // La caché de cercanas se borra después del commit: si se borrara dentro,
    // otra petición podría volver a llenarla con los datos de antes.
    const gestoresParaInvalidar = new Set<string>();
    const resultado = await this.dataSource.transaction((manager) =>
      trabajo(
        new RepositorioEstacionesTypeorm(
          manager.getRepository(EstacionEntity),
          undefined,
          (gestorId) => {
            gestoresParaInvalidar.add(gestorId);
          },
        ),
      ),
    );
    await Promise.all(
      [...gestoresParaInvalidar].map((gestorId) =>
        this.consultaCercanas.invalidarCatalogo(gestorId),
      ),
    );
    return resultado;
  }
}
