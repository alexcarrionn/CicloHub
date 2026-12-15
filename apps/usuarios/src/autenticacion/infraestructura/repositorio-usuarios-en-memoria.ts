import { RepositorioEnMemoria } from '@app/shared';
import { Usuario } from '../dominio/usuario';
import { Email } from '../dominio/email';
import { RepositorioUsuarios } from '../dominio/repositorio-usuarios';

/**
 * Repositorio en memoria, para las pruebas y hasta que esté la base de datos.
 * Después se sustituye en el módulo por el de TypeORM.
 */
export class RepositorioUsuariosEnMemoria
  extends RepositorioEnMemoria<Usuario>
  implements RepositorioUsuarios
{
  findByEmail(email: Email): Promise<Usuario | null> {
    return Promise.resolve(
      this.todas().find((usuario) => usuario.email.equals(email)) ?? null,
    );
  }
}
