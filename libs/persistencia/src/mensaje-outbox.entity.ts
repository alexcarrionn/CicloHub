import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/** Modelo PostgreSQL compartido para los eventos pendientes de publicación. */
@Entity('outbox')
@Index('IDX_outbox_pendientes', ['creadoEn', 'idEvento'], {
  where: '"publicado_en" IS NULL',
})
@Index('IDX_outbox_pendientes_orden', ['clave', 'secuencia'], {
  where: '"publicado_en" IS NULL',
})
@Index('UQ_outbox_clave_secuencia', ['clave', 'secuencia'], { unique: true })
export class MensajeOutboxEntity {
  @PrimaryColumn('uuid', { name: 'id_evento' })
  idEvento!: string;

  @Column({ name: 'tipo', type: 'varchar' })
  tipo!: string;

  @Column({ name: 'topic', type: 'varchar' })
  topic!: string;

  @Column({ name: 'clave', type: 'varchar' })
  clave!: string;

  /** Orden incremental de los eventos del agregado. */
  @Column({ name: 'secuencia', type: 'bigint' })
  secuencia!: string;

  @Column({ name: 'payload', type: 'jsonb' })
  payload!: object;

  @Column({
    name: 'creado_en',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  creadoEn!: Date;

  @Column({ name: 'publicado_en', type: 'timestamptz', nullable: true })
  publicadoEn!: Date | null;

  @Column({ name: 'intentos', type: 'integer', default: 0 })
  intentos!: number;

  @Column({ name: 'ultimo_error', type: 'text', nullable: true })
  ultimoError!: string | null;
}
