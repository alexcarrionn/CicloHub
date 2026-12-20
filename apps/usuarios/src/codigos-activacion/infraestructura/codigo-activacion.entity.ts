import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * Fila de la tabla `codigos_activacion`. Es el modelo de persistencia: el
 * agregado `CodigoActivacion` no sabe nada de TypeORM y el
 * `CodigoActivacionPersistenciaMapper` convierte entre los dos.
 *
 * No hay columna de estado: se calcula con `usado_en` y `caduca_en`.
 */
@Entity('codigos_activacion')
@Index('IDX_codigos_activacion_gestor', ['gestorId'])
export class CodigoActivacionEntity {
  /** UUID generado en el dominio, no por la base de datos. */
  @PrimaryColumn('uuid')
  id!: string;

  /** El índice único es la garantía final contra códigos repetidos. */
  @Index('UQ_codigos_activacion_codigo', { unique: true })
  @Column({ type: 'varchar', length: 8 })
  codigo!: string;

  @Column({ name: 'gestor_id', type: 'uuid' })
  gestorId!: string;

  @Column({ name: 'emitido_en', type: 'timestamptz' })
  emitidoEn!: Date;

  @Column({ name: 'caduca_en', type: 'timestamptz' })
  caducaEn!: Date;

  @Column({ name: 'usado_en', type: 'timestamptz', nullable: true })
  usadoEn!: Date | null;
}
