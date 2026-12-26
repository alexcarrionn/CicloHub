import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

/** Registro idempotente de eventos de integración consumidos por prestamos. */
@Entity('eventos_procesados')
export class EventoProcesadoEntity {
  @PrimaryColumn({ name: 'id_evento', type: 'uuid' })
  idEvento!: string;

  @Column({ name: 'tipo', type: 'varchar' })
  tipo!: string;

  @CreateDateColumn({ name: 'procesado_en', type: 'timestamptz' })
  procesadoEn!: Date;
}
