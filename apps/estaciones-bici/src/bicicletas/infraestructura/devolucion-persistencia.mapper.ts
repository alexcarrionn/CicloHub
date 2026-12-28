import { UniqueEntityID } from '@app/shared';
import { Devolucion } from '../dominio/devolucion';
import { DevolucionEntity } from './devolucion.entity';

/** Convierte entre el intento de devolución y su fila. */
export class DevolucionPersistenciaMapper {
  static aPersistencia(devolucion: Devolucion): DevolucionEntity {
    const fila = new DevolucionEntity();
    fila.intentoId = devolucion.id.value;
    fila.bicicletaId = devolucion.bicicletaId;
    fila.gestorId = devolucion.gestorId;
    fila.estacionId = devolucion.estacionId;
    fila.pasoId = devolucion.pasoId;
    fila.estado = devolucion.estado;
    return fila;
  }

  static aDominio(fila: DevolucionEntity): Devolucion {
    return Devolucion.reconstruir(
      {
        bicicletaId: fila.bicicletaId,
        gestorId: fila.gestorId,
        estacionId: fila.estacionId,
        pasoId: fila.pasoId,
        estado: fila.estado,
      },
      UniqueEntityID.create(fila.intentoId),
    );
  }
}
