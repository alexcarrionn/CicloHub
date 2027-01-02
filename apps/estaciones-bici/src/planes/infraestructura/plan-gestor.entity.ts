import { Check, Column, Entity, PrimaryColumn } from 'typeorm';
import { PlanGestor } from '../dominio/plan-gestor';

/** Copia del plan de cada gestor, que llega con `GestorAutorizado`. */
@Entity('planes_gestores')
@Check('CK_planes_gestores_plan', `"plan" IN ('BASICO', 'PREMIUM')`)
export class PlanGestorEntity {
  @PrimaryColumn({ name: 'gestor_id', type: 'uuid' })
  gestorId!: string;

  @Column({ name: 'plan', type: 'varchar' })
  plan!: PlanGestor;
}
