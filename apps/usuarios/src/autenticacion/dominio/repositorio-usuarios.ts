import { Either, Repository } from '@app/shared';
import { Usuario } from './usuario';
import { Email } from './email';
import { EmailYaRegistradoError } from './errores/email-ya-registrado.error';

/** Puerto del almacén de usuarios. El email es único en toda la plataforma. */
export abstract class RepositorioUsuarios extends Repository<Usuario> {
  /**
   * Devuelve `null` si no existe. No filtra por gestor a propósito: quien
   * inicia sesión todavía no tiene token, y es su registro el que dice a qué
   * gestor pertenece.
   */
  abstract findByEmail(email: Email): Promise<Usuario | null>;

  /**
   * Guarda un usuario nuevo. Si ya hay otro con el mismo email devuelve
   * `EmailYaRegistradoError`: pasa cuando llegan dos altas a la vez y las dos
   * superan la comprobación previa del servicio.
   */
  abstract guardarNuevo(
    usuario: Usuario,
  ): Promise<Either<EmailYaRegistradoError, void>>;
}
