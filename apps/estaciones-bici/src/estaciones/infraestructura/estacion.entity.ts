import { Column, Entity, Index, OneToMany, PrimaryColumn } from 'typeorm';
import { EstadoEstacion } from '../dominio/estado-estacion';
import { AnclajeEntity } from './anclaje.entity';

/**
 * Tabla de estaciones. Los anclajes operativos no se guardan: se calculan
 * contando los que están OPERATIVO.
 */
@Entity('estaciones')
export class EstacionEntity {
  /** Lo genera el dominio, no la base de datos. */
  @PrimaryColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'gestor_id', type: 'varchar' })
  gestorId!: string;

  /** Calle o plaza. Con el código postal forma la dirección. */
  @Column({ name: 'nombre', type: 'varchar' })
  nombre!: string;

  @Column({ name: 'codigo_postal', type: 'varchar' })
  codigoPostal!: string;

  @Column({ name: 'latitud', type: 'double precision' })
  latitud!: number;

  @Column({ name: 'longitud', type: 'double precision' })
  longitud!: number;

  /** Número de anclajes con los que se dio de alta. */
  @Column({ name: 'capacidad', type: 'int' })
  capacidad!: number;

  @Column({ name: 'estado', type: 'varchar' })
  estado!: EstadoEstacion;

  /** Se guardan con la estación, porque son parte del mismo agregado. */
  @OneToMany(() => AnclajeEntity, (anclaje) => anclaje.estacion, {
    cascade: true,
  })
  anclajes!: AnclajeEntity[];
}
