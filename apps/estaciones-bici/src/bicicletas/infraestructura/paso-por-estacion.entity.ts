import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/** Tabla del histórico: una fila por cada vez que se deja una bici (E3-132). */
@Entity('historial_bicicletas')
@Index('IDX_historial_bicicletas_gestor_bici', [
  'gestorId',
  'bicicletaId',
  'llegadaEn',
])
export class PasoPorEstacionEntity {
  /** Lo genera el dominio, no la base de datos. */
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'gestor_id', type: 'varchar' })
  gestorId!: string;

  @Column({ name: 'bicicleta_id', type: 'uuid' })
  bicicletaId!: string;

  @Column({ name: 'estacion_id', type: 'uuid' })
  estacionId!: string;

  @Column({ name: 'llegada_en', type: 'timestamptz' })
  llegadaEn!: Date;
}
