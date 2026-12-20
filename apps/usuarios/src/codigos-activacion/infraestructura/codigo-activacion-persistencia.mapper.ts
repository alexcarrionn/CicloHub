import { UniqueEntityID } from '@app/shared';
import { Codigo } from '../dominio/codigo';
import { CodigoActivacion } from '../dominio/codigo-activacion';
import { CodigoActivacionEntity } from './codigo-activacion.entity';

/**
 * Convierte entre el agregado `CodigoActivacion` y su fila de la base de
 * datos. Al reconstruir se reutiliza el id y no se generan eventos.
 */
export class CodigoActivacionPersistenciaMapper {
  static aDominio(fila: CodigoActivacionEntity): CodigoActivacion {
    const codigo = Codigo.create(fila.codigo);
    if (codigo.isLeft()) {
      // Solo pasa si alguien escribe en la tabla sin pasar por el dominio.
      throw new Error(
        `Código de activación guardado no válido: ${fila.codigo}`,
      );
    }
    return CodigoActivacion.reconstruir(
      {
        codigo: codigo.value,
        gestorId: fila.gestorId,
        emitidoEn: fila.emitidoEn,
        caducaEn: fila.caducaEn,
        usadoEn: fila.usadoEn,
      },
      UniqueEntityID.create(fila.id),
    );
  }

  static aPersistencia(codigo: CodigoActivacion): CodigoActivacionEntity {
    const fila = new CodigoActivacionEntity();
    fila.id = codigo.id.value;
    fila.codigo = codigo.codigo.valor;
    fila.gestorId = codigo.gestorId;
    fila.emitidoEn = codigo.emitidoEn;
    fila.caducaEn = codigo.caducaEn;
    fila.usadoEn = codigo.usadoEn;
    return fila;
  }
}
