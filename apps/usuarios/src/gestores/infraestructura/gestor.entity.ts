import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
} from 'typeorm';

/** Modelo de persistencia de `Gestor` (tabla `gestores`). */
@Entity('gestores')
@Check('ck_gestores_plan', `"plan" IN ('BASICO', 'PREMIUM')`)
export class GestorEntity {
  /** Es el `gestorId` de todo lo del gestor. Lo genera el dominio. */
  @PrimaryColumn('uuid')
  id: string;

  @Column('text')
  organizacion: string;

  @Column('varchar', { length: 10 })
  plan: string;

  /** Solo de persistencia: cuándo se autorizó. */
  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;
}
