import { Either, left, RepositorioEnMemoria, right } from '@app/shared';
import { Usuario } from '../dominio/usuario';
import { Email } from '../dominio/email';
import { EmailYaRegistradoError } from '../dominio/errores/email-ya-registrado.error';
import { RepositorioUsuarios } from '../dominio/repositorio-usuarios';

/** Repositorio en memoria, para las pruebas unitarias de los servicios. */
export class RepositorioUsuariosEnMemoria
  extends RepositorioEnMemoria<Usuario>
  implements RepositorioUsuarios
{
  findByEmail(email: Email): Promise<Usuario | null> {
    return Promise.resolve(
      this.todas().find((usuario) => usuario.email.equals(email)) ?? null,
    );
  }

  async guardarNuevo(
    usuario: Usuario,
  ): Promise<Either<EmailYaRegistradoError, void>> {
    if (await this.findByEmail(usuario.email)) {
      return left(EmailYaRegistradoError.create());
    }
    await this.save(usuario);
    return right(undefined);
  }
}
