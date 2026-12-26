import { Injectable } from '@nestjs/common';
import { MensajeOutboxEntity } from '@app/persistencia';
import { DataSource } from 'typeorm';
import {
  RepositoriosTransaccionAlquileres,
  TransaccionAlquileres,
} from '../aplicacion/transaccion-alquileres';
import { AlquilerEntity } from './alquiler.entity';
import { BicicletaAlquilableEntity } from './bicicleta-alquilable.entity';
import { EventoProcesadoEntity } from './evento-procesado.entity';
import { LimitesUsoEntity } from './limites-uso.entity';
import { RepositorioAlquileresTypeorm } from './repositorio-alquileres-typeorm';
import { RepositorioBicicletasAlquilablesTypeorm } from './repositorio-bicicletas-alquilables-typeorm';
import { RepositorioEventosProcesadosTypeorm } from './repositorio-eventos-procesados-typeorm';
import { RepositorioLimitesUsoTypeorm } from './repositorio-limites-uso-typeorm';
import { RegistroOutboxAlquileresTypeorm } from './registro-outbox-alquileres-typeorm';

/** Agrupa alquiler, consumo de uso y Outbox en una transacción PostgreSQL. */
@Injectable()
export class TransaccionAlquileresTypeorm extends TransaccionAlquileres {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccionAlquileres) => Promise<T>,
  ): Promise<T> {
    return this.dataSource.transaction((manager) =>
      trabajo({
        alquileres: new RepositorioAlquileresTypeorm(
          manager.getRepository(AlquilerEntity),
        ),
        bicicletas: new RepositorioBicicletasAlquilablesTypeorm(
          manager.getRepository(BicicletaAlquilableEntity),
        ),
        limitesUso: new RepositorioLimitesUsoTypeorm(
          manager.getRepository(LimitesUsoEntity),
        ),
        outbox: new RegistroOutboxAlquileresTypeorm(
          manager.getRepository(MensajeOutboxEntity),
        ),
        eventosProcesados: new RepositorioEventosProcesadosTypeorm(
          manager.getRepository(EventoProcesadoEntity),
        ),
      }),
    );
  }
}
