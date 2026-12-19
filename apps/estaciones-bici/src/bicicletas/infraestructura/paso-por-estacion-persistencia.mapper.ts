import { UniqueEntityID } from '@app/shared';
import { PasoPorEstacion } from '../dominio/paso-por-estacion';
import { PasoPorEstacionEntity } from './paso-por-estacion.entity';

/** Convierte un paso del histórico entre el dominio y su tabla. */
export class PasoPorEstacionPersistenciaMapper {
  static aPersistencia(paso: PasoPorEstacion): PasoPorEstacionEntity {
    const entity = new PasoPorEstacionEntity();
    entity.id = paso.id.value;
    entity.gestorId = paso.gestorId;
    entity.bicicletaId = paso.bicicletaId;
    entity.estacionId = paso.estacionId;
    entity.llegadaEn = paso.llegadaEn;
    return entity;
  }

  static aDominio(entity: PasoPorEstacionEntity): PasoPorEstacion {
    return PasoPorEstacion.reconstruir(
      {
        gestorId: entity.gestorId,
        bicicletaId: entity.bicicletaId,
        estacionId: entity.estacionId,
        llegadaEn: entity.llegadaEn,
      },
      UniqueEntityID.create(entity.id),
    );
  }
}
