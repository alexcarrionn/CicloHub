import { ResumenIncidencia } from '../aplicacion/vista-incidencias';
import { IncidenciaEntity } from './incidencia.entity';

/** Convierte entre el resumen de la vista y el documento de MongoDB. */
export class IncidenciaVistaMapper {
  static aPersistencia(resumen: ResumenIncidencia): IncidenciaEntity {
    return {
      _id: resumen.id,
      tipo: resumen.tipo,
      gestorId: resumen.gestorId,
      bicicletaId: resumen.bicicletaId,
      estacionId: resumen.estacionId,
      usuarioId: resumen.usuarioId,
      descripcion: resumen.descripcion,
      estado: resumen.estado,
      creadaEn: resumen.creadaEn,
    };
  }

  static aDominio({ _id: id, ...campos }: IncidenciaEntity): ResumenIncidencia {
    return {
      id,
      tipo: campos.tipo,
      gestorId: campos.gestorId,
      bicicletaId: campos.bicicletaId,
      estacionId: campos.estacionId,
      usuarioId: campos.usuarioId,
      descripcion: campos.descripcion,
      estado: campos.estado,
      creadaEn: campos.creadaEn,
    };
  }
}
