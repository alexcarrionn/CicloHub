import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/** Modelo PostgreSQL compartido para los eventos pendientes de publicación. */
@Entity('outbox')
@Index('IDX_outbox_pendientes', ['creadoEn', 'idEvento'], {
  where: '"publicado_en" IS NULL',
})
export class MensajeOutboxEntity {
  @PrimaryColumn('uuid', { name: 'id_evento' })
  idEvento!: string;

  @Column({ name: 'tipo', type: 'varchar' })
  tipo!: string;

  @Column({ name: 'topic', type: 'varchar' })
  topic!: string;

  @Column({ name: 'clave', type: 'varchar' })
  clave!: string;

  @Column({ name: 'payload', type: 'jsonb' })
  payload!: Record<string, unknown>;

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
