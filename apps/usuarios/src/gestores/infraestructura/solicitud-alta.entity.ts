import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';
import { LONGITUD_MAXIMA_EMAIL } from '../../autenticacion/dominio/email';

/**
 * Nombre del índice que impide dos solicitudes pendientes con el mismo email.
 * El repositorio lo reconoce cuando PostgreSQL rechaza un guardado.
 */
export const INDICE_EMAIL_PENDIENTE = 'uq_solicitudes_alta_email_pendiente';

/** Modelo de persistencia de `SolicitudAlta` (tabla `solicitudes_alta`). */
@Entity('solicitudes_alta')
// Único solo entre las pendientes: tras un rechazo se puede volver a pedir.
// Lo comprueba la base de datos, así que vale aunque lleguen dos a la vez.
@Index(INDICE_EMAIL_PENDIENTE, ['email'], {
  unique: true,
  where: `"estado" = 'PENDIENTE'`,
})
@Check('ck_solicitudes_alta_plan', `"plan" IN ('BASICO', 'PREMIUM')`)
@Check(
  'ck_solicitudes_alta_estado',
  `"estado" IN ('PENDIENTE', 'AUTORIZADA', 'RECHAZADA')`,
)
export class SolicitudAltaEntity {
  /** El UUID lo genera el dominio, no la base de datos. */
  @PrimaryColumn('uuid')
  id: string;

  // Los textos libres van como text: el dominio no fija una longitud máxima.
  @Column('text')
  nombre: string;

  @Column('text')
  apellidos: string;

  @Column('text')
  organizacion: string;

  /** El + y hasta 12 cifras (FORMATO_TELEFONO). */
  @Column('varchar', { length: 16 })
  telefono: string;

  /** Ya normalizado por el dominio: sin espacios y en minúsculas. */
  @Column('varchar', { length: LONGITUD_MAXIMA_EMAIL })
  email: string;

  /** Hash de bcrypt (60 caracteres). Nunca la contraseña en claro. */
  @Column('varchar', { name: 'hash_contrasena', length: 60 })
  hashContrasena: string;

  @Column('varchar', { length: 10 })
  plan: string;

  @Column('varchar', { length: 10 })
  estado: string;

  /** Solo de persistencia: para que el admin las revise por orden (E3-85). */
  @CreateDateColumn({ name: 'creada_en', type: 'timestamptz' })
  creadaEn: Date;
}
