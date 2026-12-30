import { Check, Column, Entity, Index, PrimaryColumn } from 'typeorm';

/** Modelo PostgreSQL del agregado Alquiler. */
@Entity('alquileres')
@Index('UQ_alquileres_bicicleta_activa', ['bicicletaId'], {
  unique: true,
  where: '"fecha_fin" IS NULL',
})
@Index('UQ_alquileres_usuario_activo', ['usuarioId'], {
  unique: true,
  where: '"fecha_fin" IS NULL',
})
@Index('IDX_alquileres_gestor_usuario_inicio', [
  'gestorId',
  'usuarioId',
  'inicio',
])
@Check('CK_alquileres_minutos_extra_no_negativos', '"minutos_extra" >= 0')
@Check(
  'CK_alquileres_fin_no_anterior_inicio',
  '"fecha_fin" IS NULL OR "fecha_fin" >= "fecha_inicio"',
)
export class AlquilerEntity {
  /** El identificador lo genera el dominio. */
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'bicicleta_id', type: 'uuid' })
  bicicletaId!: string;

  @Column({ name: 'usuario_id', type: 'uuid' })
  usuarioId!: string;

  @Column({ name: 'gestor_id', type: 'uuid' })
  gestorId!: string;

  @Column({ name: 'fecha_inicio', type: 'timestamptz' })
  inicio!: Date;

  @Column({ name: 'fecha_fin', type: 'timestamptz', nullable: true })
  fin!: Date | null;

  /** Estación en la que se devolvió la bici (E3-72). */
  @Column({ name: 'estacion_fin_id', type: 'uuid', nullable: true })
  estacionFinId!: string | null;

  /** Tiempo extra por estación llena (E3-72). */
  @Column({ name: 'minutos_extra', type: 'integer', default: 0 })
  minutosExtra!: number;
}
