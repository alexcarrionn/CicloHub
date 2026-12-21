import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';
import { LONGITUD_MAXIMA_EMAIL } from '../dominio/email';

/** Nombre del índice único del email, que es único en toda la plataforma. */
export const INDICE_EMAIL_USUARIO = 'uq_usuarios_email';

/** Modelo de persistencia de `Usuario` (tabla `usuarios`). */
@Entity('usuarios')
@Index(INDICE_EMAIL_USUARIO, ['email'], { unique: true })
// Multi-tenant: los usuarios de un gestor se buscan siempre por su gestorId.
@Index('idx_usuarios_gestor_id', ['gestorId'])
@Check('ck_usuarios_rol', `"rol" IN ('ADMIN', 'GESTOR', 'USUARIO')`)
@Check('ck_usuarios_estado', `"estado" IN ('PENDIENTE', 'ACTIVO')`)
// La misma regla que el dominio: el ADMIN no es de ningún gestor y los demás sí.
@Check(
  'ck_usuarios_gestor_segun_rol',
  `("rol" = 'ADMIN') = ("gestor_id" IS NULL)`,
)
export class UsuarioEntity {
  /** El UUID lo genera el dominio, no la base de datos. */
  @PrimaryColumn('uuid')
  id: string;

  /** Ya normalizado por el dominio: sin espacios y en minúsculas. */
  @Column('varchar', { length: LONGITUD_MAXIMA_EMAIL })
  email: string;

  /** Hash de bcrypt (60 caracteres). Nunca la contraseña en claro. */
  @Column('varchar', { name: 'hash_contrasena', length: 60 })
  hashContrasena: string;

  @Column('varchar', { length: 10 })
  rol: string;

  @Column('varchar', { length: 10 })
  estado: string;

  /** Sin clave ajena, como el resto de tablas que guardan el gestorId. */
  @Column('uuid', { name: 'gestor_id', nullable: true })
  gestorId: string | null;

  // Datos personales: solo los tiene un USUARIO (los cuatro o ninguno).
  @Column('text', { nullable: true })
  nombre: string | null;

  @Column('text', { nullable: true })
  apellidos: string | null;

  @Column('varchar', { length: 16, nullable: true })
  telefono: string | null;

  /** `date` sin hora: pg lo devuelve como texto AAAA-MM-DD, igual que el dominio. */
  @Column('date', { name: 'fecha_nacimiento', nullable: true })
  fechaNacimiento: string | null;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;
}
