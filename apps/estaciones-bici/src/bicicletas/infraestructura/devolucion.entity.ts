import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';
import { EstadoDevolucion } from '../dominio/devolucion';

/** Intentos de devolución (E3-72). El id es el que manda prestamos. */
@Entity('devoluciones')
export class DevolucionEntity {
  @PrimaryColumn({ name: 'intento_id', type: 'uuid' })
  intentoId!: string;

  @Column({ name: 'bicicleta_id', type: 'uuid' })
  bicicletaId!: string;

  @Index('IDX_devoluciones_gestor_id')
  @Column({ name: 'gestor_id', type: 'uuid' })
  gestorId!: string;

  @Column({ name: 'estacion_id', type: 'uuid' })
  estacionId!: string;

  @Column({ name: 'paso_id', type: 'uuid', nullable: true })
  pasoId!: string | null;

  @Column({ name: 'estado', type: 'varchar', length: 10 })
  estado!: EstadoDevolucion;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn!: Date;
}
