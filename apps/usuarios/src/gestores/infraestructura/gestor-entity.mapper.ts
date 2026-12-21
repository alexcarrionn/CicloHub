import { UniqueEntityID } from '@app/shared';
import { Gestor } from '../dominio/gestor';
import { Plan } from '../dominio/plan';
import { GestorEntity } from './gestor.entity';

/** Convierte entre el agregado `Gestor` y su fila de la base de datos. */
export class GestorEntityMapper {
  /** Reconstruye el agregado con su `id`, sin generar eventos. */
  static aDominio(fila: GestorEntity): Gestor {
    const plan = Plan.create(fila.plan);
    // Con el CHECK de la tabla no pasa: serían datos corruptos.
    if (plan.isLeft()) {
      throw new Error('Gestor guardado con plan no válido');
    }
    return Gestor.create(
      { organizacion: fila.organizacion, plan: plan.value },
      UniqueEntityID.create(fila.id),
    );
  }

  /** `creadoEn` no se pone: lo rellena la base de datos al insertar. */
  static aPersistencia(gestor: Gestor): GestorEntity {
    const fila = new GestorEntity();
    fila.id = gestor.id.value;
    fila.organizacion = gestor.organizacion;
    fila.plan = gestor.plan.nombre;
    return fila;
  }
}
