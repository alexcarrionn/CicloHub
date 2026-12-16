import { Repository } from '@app/shared';
import { Usuario } from './usuario';
import { Email } from './email';

/** Puerto del almacén de usuarios. El email es único en toda la plataforma. */
export abstract class RepositorioUsuarios extends Repository<Usuario> {
  /**
   * Devuelve `null` si no existe. No filtra por gestor a propósito: quien
   * inicia sesión todavía no tiene token, y es su registro el que dice a qué
   * gestor pertenece.
   */
  abstract findByEmail(email: Email): Promise<Usuario | null>;
}
