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
@Check(
  'ck_gestores_limite_diario_no_negativo',
  '"limite_diario_minutos" IS NULL OR "limite_diario_minutos" >= 0',
)
@Check(
  'ck_gestores_limite_semanal_no_negativo',
  '"limite_semanal_minutos" IS NULL OR "limite_semanal_minutos" >= 0',
)
export class GestorEntity {
  /** Es el `gestorId` de todo lo del gestor. Lo genera el dominio. */
  @PrimaryColumn('uuid')
  id: string;

  @Column('text')
  organizacion: string;

  @Column('varchar', { length: 10 })
  plan: string;

  @Column('integer', { name: 'limite_diario_minutos', nullable: true })
  limiteDiarioMinutos: number | null;

  @Column('integer', { name: 'limite_semanal_minutos', nullable: true })
  limiteSemanalMinutos: number | null;

  /** Solo de persistencia: cuándo se autorizó. */
  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;
}
