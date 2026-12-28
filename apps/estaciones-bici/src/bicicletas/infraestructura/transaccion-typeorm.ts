import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MensajeOutboxEntity } from '@app/persistencia';
import { ConsultaEstacionesCercanas } from '../../estaciones/aplicacion/consulta-estaciones-cercanas';
import { EstacionEntity } from '../../estaciones/infraestructura/estacion.entity';
import { RepositorioEstacionesTypeorm } from '../../estaciones/infraestructura/repositorio-estaciones-typeorm';
import {
  RepositoriosTransaccion,
  Transaccion,
} from '../aplicacion/transaccion';
import { BicicletaEntity } from './bicicleta.entity';
import { DevolucionEntity } from './devolucion.entity';
import { RepositorioDevolucionesTypeorm } from './repositorio-devoluciones-typeorm';
import { PasoPorEstacionEntity } from './paso-por-estacion.entity';
import { RepositorioBicicletasTypeorm } from './repositorio-bicicletas-typeorm';
import { RepositorioHistorialBicicletasTypeorm } from './repositorio-historial-bicicletas-typeorm';
import { RepositorioOutboxTypeorm } from './repositorio-outbox-typeorm';
import { EventoProcesadoEntity } from './evento-procesado.entity';
import { RepositorioEventosProcesadosTypeorm } from './repositorio-eventos-procesados-typeorm';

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
        historial: new RepositorioHistorialBicicletasTypeorm(
          manager.getRepository(PasoPorEstacionEntity),
        ),
        outbox: new RepositorioOutboxTypeorm(
          manager.getRepository(MensajeOutboxEntity),
        ),
        eventosProcesados: new RepositorioEventosProcesadosTypeorm(
          manager.getRepository(EventoProcesadoEntity),
        ),
        devoluciones: new RepositorioDevolucionesTypeorm(
          manager.getRepository(DevolucionEntity),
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
