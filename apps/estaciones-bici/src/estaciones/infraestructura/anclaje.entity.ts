import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
} from 'typeorm';
import { EstadoAnclaje } from '../dominio/estado-anclaje';
// Solo el tipo: con un import normal habría un ciclo entre los dos ficheros.
import type { EstacionEntity } from './estacion.entity';

/** Tabla de anclajes. Cada uno pertenece a una estación. */
@Entity('anclajes')
@Unique(['estacion', 'numero'])
export class AnclajeEntity {
  /** Lo genera el dominio, no la base de datos. */
  @PrimaryColumn('uuid')
  id!: string;

  /** Posición en la estación, de 1 a la capacidad. */
  @Column({ name: 'numero', type: 'int' })
  numero!: number;

  @Column({ name: 'estado', type: 'varchar' })
  estado!: EstadoAnclaje;

  /** Bici anclada, o `null` si está libre. No puede estar en dos anclajes. */
  @Column({ name: 'bicicleta_id', type: 'uuid', nullable: true, unique: true })
  bicicletaId!: string | null;

  @ManyToOne('EstacionEntity', 'anclajes', { nullable: false })
  @JoinColumn({ name: 'estacion_id' })
  estacion!: EstacionEntity;
}
