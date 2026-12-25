import { Check, Column, Entity, PrimaryColumn } from 'typeorm';

/** Proyección local de límites de uso por gestor. */
@Entity('limites_uso')
@Check(
  'CK_limites_uso_diario_no_negativo',
  '"limite_diario_minutos" IS NULL OR "limite_diario_minutos" >= 0',
)
@Check(
  'CK_limites_uso_semanal_no_negativo',
  '"limite_semanal_minutos" IS NULL OR "limite_semanal_minutos" >= 0',
)
export class LimitesUsoEntity {
  /** El id de gestor también es la clave primaria de esta proyección. */
  @PrimaryColumn({ name: 'gestor_id', type: 'uuid' })
  gestorId!: string;

  @Column({ name: 'limite_diario_minutos', type: 'integer', nullable: true })
  limiteDiarioMinutos!: number | null;

  @Column({ name: 'limite_semanal_minutos', type: 'integer', nullable: true })
  limiteSemanalMinutos!: number | null;
}
