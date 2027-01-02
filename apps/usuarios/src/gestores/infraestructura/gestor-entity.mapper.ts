import { UniqueEntityID } from '@app/shared';
import { Gestor } from '../dominio/gestor';
import { Plan } from '../dominio/plan';
import { LimitesUso } from '../dominio/limites-uso';
import { GestorEntity } from './gestor.entity';

/** Convierte entre el agregado `Gestor` y su fila de la base de datos. */
export class GestorEntityMapper {
  /** Reconstruye el agregado con su `id`, sin generar eventos. */
  static aDominio(fila: GestorEntity): Gestor {
    const plan = Plan.create(fila.plan);
    if (plan.isLeft()) {
      throw new Error('Gestor guardado con plan no válido');
    }

    const limitesUsoOrError = LimitesUso.create({
      limiteDiarioMinutos: fila.limiteDiarioMinutos,
      limiteSemanalMinutos: fila.limiteSemanalMinutos,
    });
    if (limitesUsoOrError.isLeft()) {
      throw new Error('Gestor guardado con límites de uso no válidos');
    }

    return Gestor.create(
      {
        organizacion: fila.organizacion,
        plan: plan.value,
        limitesUso: limitesUsoOrError.value,
      },
      UniqueEntityID.create(fila.id),
    );
  }

  /** `creadoEn` no se pone: lo rellena la base de datos al insertar. */
  static aPersistencia(gestor: Gestor): GestorEntity {
    const fila = new GestorEntity();
    fila.id = gestor.id.value;
    fila.organizacion = gestor.organizacion;
    fila.plan = gestor.plan.nombre;
    fila.limiteDiarioMinutos = gestor.limitesUso.limiteDiarioMinutos;
    fila.limiteSemanalMinutos = gestor.limitesUso.limiteSemanalMinutos;
    return fila;
  }
}
