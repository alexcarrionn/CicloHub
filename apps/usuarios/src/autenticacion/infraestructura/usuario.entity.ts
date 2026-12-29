import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';
import { LONGITUD_MAXIMA_EMAIL } from '../dominio/email';

/**
 * Nombre del índice que impide dos usuarios con el mismo email. El
 * repositorio lo reconoce cuando PostgreSQL rechaza un guardado, por ejemplo
 * si dos activaciones con el mismo email llegan a la vez.
 */
export const INDICE_EMAIL_USUARIOS = 'uq_usuarios_email';

/**
 * Modelo de persistencia de `Usuario` (tabla `usuarios`). El agregado no sabe
 * nada de TypeORM: el `UsuarioPersistenciaMapper` convierte entre los dos.
 *
 * `DatosPersonales` es un valor sin identidad propia, así que va en columnas
 * de la misma fila. Son nulas porque un ADMIN o un GESTOR no los tienen.
 */
@Entity('usuarios')
@Index(INDICE_EMAIL_USUARIOS, ['email'], { unique: true })
// Multi-tenant: las consultas de los usuarios de un gestor filtran por él.
@Index('idx_usuarios_gestor', ['gestorId'])
@Check(
  'ck_usuarios_rol',
  `"rol" IN ('ADMIN', 'GESTOR', 'USUARIO', 'TRANSPORTISTA')`,
)
@Check('ck_usuarios_estado', `"estado" IN ('PENDIENTE', 'ACTIVO')`)
// La misma regla que el dominio: el ADMIN no es de ningún gestor y los demás sí.
@Check(
  'ck_usuarios_gestor_segun_rol',
  `("rol" = 'ADMIN') = ("gestor_id" IS NULL)`,
)
export class UsuarioEntity {
  /** El UUID lo genera el dominio, no la base de datos. */
  @PrimaryColumn('uuid')
  id!: string;

  /** Ya normalizado por el dominio: sin espacios y en minúsculas. */
  @Column('varchar', { length: LONGITUD_MAXIMA_EMAIL })
  email!: string;

  /** Hash de bcrypt (60 caracteres). Nunca la contraseña en claro. */
  @Column('varchar', { name: 'hash_contrasena', length: 60 })
  hashContrasena!: string;

  @Column('varchar', { length: 15 })
  rol!: string;

  @Column('varchar', { length: 10 })
  estado!: string;

  /** `null` solo en el ADMIN, que no pertenece a ningún gestor. */
  @Column('uuid', { name: 'gestor_id', nullable: true })
  gestorId!: string | null;

  // Los textos libres van como text: el dominio no fija una longitud máxima.
  @Column('text', { nullable: true })
  nombre!: string | null;

  @Column('text', { nullable: true })
  apellidos!: string | null;

  /** El + y hasta 12 cifras (FORMATO_TELEFONO). */
  @Column('varchar', { length: 16, nullable: true })
  telefono!: string | null;

  /**
   * Tipo `date`, sin hora: el driver de PostgreSQL lo devuelve como texto
   * AAAA-MM-DD, igual que lo guarda el dominio, y no cambia según la zona.
   */
  @Column('date', { name: 'fecha_nacimiento', nullable: true })
  fechaNacimiento!: string | null;

  /** Cuándo aceptó la política de privacidad (E3-82). */
  @Column('timestamptz', { name: 'privacidad_aceptada_en', nullable: true })
  privacidadAceptadaEn!: Date | null;

  /** Solo de persistencia: lo rellena la base de datos al insertar. */
  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn!: Date;
}
