import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
// Solo los tipos: las relaciones se nombran con texto, como en anclajes
import type { EstacionEntity } from '../../estaciones/infraestructura/estacion.entity';
import type { BicicletaEntity } from './bicicleta.entity';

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

  /**
   * Claves foráneas: no puede haber un paso de una bici o estación que no
   * existan. Solo se usan para crear las restricciones; el repositorio sigue
   * trabajando con los ids de arriba.
   */
  @ManyToOne('BicicletaEntity', { nullable: false })
  @JoinColumn({ name: 'bicicleta_id' })
  bicicleta?: BicicletaEntity;

  @ManyToOne('EstacionEntity', { nullable: false })
  @JoinColumn({ name: 'estacion_id' })
  estacion?: EstacionEntity;

  @Column({ name: 'llegada_en', type: 'timestamptz' })
  llegadaEn!: Date;
}
