import { UniqueEntityID } from '@app/shared';
import { Alquiler } from '../dominio/alquiler';
import { AlquilerEntity } from './alquiler.entity';

/** Convierte el modelo de persistencia del alquiler y el agregado de dominio. */
export class AlquilerPersistenciaMapper {
  static aPersistencia(alquiler: Alquiler): AlquilerEntity {
    const fila = new AlquilerEntity();
    fila.id = alquiler.id.value;
    fila.bicicletaId = alquiler.bicicletaId;
    fila.usuarioId = alquiler.usuarioId;
    fila.gestorId = alquiler.gestorId;
    fila.inicio = alquiler.inicio;
    fila.fin = alquiler.fin;
    fila.estacionFinId = alquiler.estacionFinId;
    fila.minutosExtra = alquiler.minutosExtra;
    return fila;
  }

  static aDominio(fila: AlquilerEntity): Alquiler {
    return Alquiler.reconstruir(
      {
        bicicletaId: fila.bicicletaId,
        usuarioId: fila.usuarioId,
        gestorId: fila.gestorId,
        inicio: fila.inicio,
        fin: fila.fin,
        estacionFinId: fila.estacionFinId,
        minutosExtra: fila.minutosExtra,
      },
      UniqueEntityID.create(fila.id),
    );
  }
}
