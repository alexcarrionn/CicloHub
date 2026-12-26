import { Check, Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { EstadoBicicletaAlquilable } from '../dominio/estado-bicicleta-alquilable';

/** Proyección local mínima de las bicicletas alquilables. */
@Entity('bicicletas_alquilables')
@Index('IDX_bicicletas_alquilables_gestor_id', ['gestorId', 'id'])
@Check(
  'CK_bicicletas_alquilables_estado',
  "\"estado\" IN ('DISPONIBLE', 'ALQUILADA', 'EN_TRANSITO', 'NO_DISPONIBLE', 'BAJA')",
)
export class BicicletaAlquilableEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'gestor_id', type: 'uuid' })
  gestorId!: string;

  @Column({ name: 'estado', type: 'varchar', length: 20 })
  estado!: EstadoBicicletaAlquilable;
}
