import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { EstadoBici } from '../dominio/estado-bici';

/** Tabla de bicicletas. */
@Entity('bicicletas')
export class BicicletaEntity {
  /** Lo genera el dominio, no la base de datos. */
  @PrimaryColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'gestor_id', type: 'varchar' })
  gestorId!: string;

  @Column({ name: 'codigo_bicicleta', type: 'varchar', unique: true })
  codigoBicicleta!: string;

  @Column({ name: 'fecha_baja', type: 'timestamptz', nullable: true })
  fechaBaja!: Date | null;

  @Column({ name: 'modelo', type: 'varchar' })
  modelo!: string;

  @Column({ name: 'estado', type: 'varchar' })
  estado!: EstadoBici;

  @Column({ name: 'fecha_alta', type: 'timestamptz' })
  fechaAlta!: Date;

  @Column({ name: 'motivo_baja', type: 'varchar', nullable: true })
  motivoBaja!: string | null;
}
