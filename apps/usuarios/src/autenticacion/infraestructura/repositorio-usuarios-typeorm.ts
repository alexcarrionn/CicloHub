import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Either, left, right } from '@app/shared';
import { QueryFailedError, Repository as RepositorioTypeorm } from 'typeorm';
import { validate as esUuid } from 'uuid';
import { Email } from '../dominio/email';
import { EmailYaRegistradoError } from '../dominio/errores/email-ya-registrado.error';
import { RepositorioUsuarios } from '../dominio/repositorio-usuarios';
import { Usuario } from '../dominio/usuario';
import { INDICE_EMAIL_USUARIOS, UsuarioEntity } from './usuario.entity';
import { UsuarioPersistenciaMapper as Mapper } from './usuario-persistencia.mapper';

/** Código de PostgreSQL para una violación de un índice único. */
const VIOLACION_UNICIDAD = '23505';

/** Rechazo de PostgreSQL porque ya hay otro usuario con ese email. */
function esEmailRepetido(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const { code, constraint } = error.driverError as {
    code?: string;
    constraint?: string;
  };
  return code === VIOLACION_UNICIDAD && constraint === INDICE_EMAIL_USUARIOS;
}

/**
 * Usuarios en PostgreSQL con TypeORM. Un id que no es un UUID no puede
 * existir, así que se responde sin preguntar a la base de datos, que daría
 * un error de sintaxis.
 */
@Injectable()
export class RepositorioUsuariosTypeorm extends RepositorioUsuarios {
  constructor(
    @InjectRepository(UsuarioEntity)
    private readonly filas: RepositorioTypeorm<UsuarioEntity>,
  ) {
    super();
  }

  async save(usuario: Usuario): Promise<void> {
    await this.filas.save(Mapper.aPersistencia(usuario));
  }

  async guardarNuevo(
    usuario: Usuario,
  ): Promise<Either<EmailYaRegistradoError, void>> {
    try {
      // insert y no save: un usuario nuevo nunca debe pisar a otro.
      await this.filas.insert(Mapper.aPersistencia(usuario));
      return right(undefined);
    } catch (error) {
      if (esEmailRepetido(error)) {
        return left(EmailYaRegistradoError.create());
      }
      throw error;
    }
  }

  async findById(id: string): Promise<Usuario | null> {
    if (!esUuid(id)) {
      return null;
    }
    const fila = await this.filas.findOneBy({ id });
    return fila ? Mapper.aDominio(fila) : null;
  }

  async findByEmail(email: Email): Promise<Usuario | null> {
    const fila = await this.filas.findOneBy({ email: email.valor });
    return fila ? Mapper.aDominio(fila) : null;
  }

  async remove(id: string): Promise<boolean> {
    if (!esUuid(id)) {
      return false;
    }
    const resultado = await this.filas.delete({ id });
    return (resultado.affected ?? 0) > 0;
  }
}
