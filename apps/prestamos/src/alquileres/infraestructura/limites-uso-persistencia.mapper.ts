import { LimitesUso } from '../dominio/limites-uso';
import { LimitesUsoEntity } from './limites-uso.entity';

/** Convierte la proyección de límites entre persistencia y dominio. */
export class LimitesUsoPersistenciaMapper {
  static aPersistencia(
    gestorId: string,
    limites: LimitesUso,
  ): LimitesUsoEntity {
    const fila = new LimitesUsoEntity();
    fila.gestorId = gestorId;
    fila.limiteDiarioMinutos = limites.limiteDiarioMinutos;
    fila.limiteSemanalMinutos = limites.limiteSemanalMinutos;
    return fila;
  }

  static aDominio(fila: LimitesUsoEntity): LimitesUso {
    const resultado = LimitesUso.create({
      limiteDiarioMinutos: fila.limiteDiarioMinutos,
      limiteSemanalMinutos: fila.limiteSemanalMinutos,
    });
    if (resultado.isLeft()) {
      throw new Error(
        `La proyección de límites del gestor ${fila.gestorId} no es válida`,
      );
    }
    return resultado.value;
  }
}
