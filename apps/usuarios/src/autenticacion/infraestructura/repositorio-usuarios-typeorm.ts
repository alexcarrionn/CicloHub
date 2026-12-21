import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository as RepositorioTypeorm } from 'typeorm';
import { Email } from '../dominio/email';
import { RepositorioUsuarios } from '../dominio/repositorio-usuarios';
import { Usuario } from '../dominio/usuario';
import { UsuarioEntity } from './usuario.entity';
import { UsuarioEntityMapper } from './usuario-entity.mapper';

/** Usuarios en PostgreSQL, con TypeORM. */
@Injectable()
export class RepositorioUsuariosTypeorm extends RepositorioUsuarios {
  constructor(
    @InjectRepository(UsuarioEntity)
    private readonly filas: RepositorioTypeorm<UsuarioEntity>,
  ) {
    super();
  }

  async save(usuario: Usuario): Promise<void> {
    await this.filas.save(UsuarioEntityMapper.aPersistencia(usuario));
  }

  async findById(id: string): Promise<Usuario | null> {
    const fila = await this.filas.findOneBy({ id });
    return fila ? UsuarioEntityMapper.aDominio(fila) : null;
  }

  async findByEmail(email: Email): Promise<Usuario | null> {
    const fila = await this.filas.findOneBy({ email: email.valor });
    return fila ? UsuarioEntityMapper.aDominio(fila) : null;
  }

  async remove(id: string): Promise<boolean> {
    const resultado = await this.filas.delete({ id });
    return (resultado.affected ?? 0) > 0;
  }
}
