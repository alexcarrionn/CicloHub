import { UniqueEntityID } from '@app/shared';
import { Bicicleta } from '../dominio/bicicleta';
import { BicicletaEntity } from './bicicleta.entity';

/** Convierte la bicicleta entre el dominio y su tabla. */
export class BicicletaPersistenciaMapper {
  static aPersistencia(bicicleta: Bicicleta): BicicletaEntity {
    const entity = new BicicletaEntity();
    entity.id = bicicleta.id.value;
    entity.gestorId = bicicleta.gestorId;
    entity.codigoBicicleta = bicicleta.codigoBicicleta;
    entity.modelo = bicicleta.modelo;
    entity.estado = bicicleta.estado;
    entity.fechaAlta = bicicleta.fechaAlta;
    entity.fechaBaja = bicicleta.fechaBaja;
    entity.motivoBaja = bicicleta.motivoBaja;
    return entity;
  }

  /**
   * Usa `create` y no `darDeAlta`, para conservar el código y la fecha que ya
   * tenía y no repetir el evento.
   */
  static aDominio(entity: BicicletaEntity): Bicicleta {
    const resultado = Bicicleta.create(
      {
        gestorId: entity.gestorId,
        codigoBicicleta: entity.codigoBicicleta,
        modelo: entity.modelo,
        estado: entity.estado,
        fechaAlta: entity.fechaAlta,
        fechaBaja: entity.fechaBaja,
        motivoBaja: entity.motivoBaja,
      },
      UniqueEntityID.create(entity.id),
    );
    // No es un error del usuario: hay un dato incorrecto en la base de datos
    if (resultado.isLeft()) {
      throw new Error(
        `Bicicleta ${entity.id} no válida en la base de datos: ${resultado.value.errorMessage}`,
      );
    }
    return resultado.value;
  }
}
