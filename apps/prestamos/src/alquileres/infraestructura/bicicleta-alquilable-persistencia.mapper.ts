import { UniqueEntityID } from '@app/shared';
import { BicicletaAlquilable } from '../dominio/bicicleta-alquilable';
import { BicicletaAlquilableEntity } from './bicicleta-alquilable.entity';

/** Convierte la proyección de bicicleta entre persistencia y dominio. */
export class BicicletaAlquilablePersistenciaMapper {
  static aPersistencia(
    bicicleta: BicicletaAlquilable,
  ): BicicletaAlquilableEntity {
    const fila = new BicicletaAlquilableEntity();
    fila.id = bicicleta.id.value;
    fila.gestorId = bicicleta.gestorId;
    fila.estado = bicicleta.estado;
    return fila;
  }

  static aDominio(fila: BicicletaAlquilableEntity): BicicletaAlquilable {
    return BicicletaAlquilable.reconstruir(
      { gestorId: fila.gestorId, estado: fila.estado },
      UniqueEntityID.create(fila.id),
    );
  }
}
