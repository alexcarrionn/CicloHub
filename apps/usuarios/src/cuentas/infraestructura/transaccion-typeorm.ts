import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { RepositorioUsuariosTypeorm } from '../../autenticacion/infraestructura/repositorio-usuarios-typeorm';
import { UsuarioEntity } from '../../autenticacion/infraestructura/usuario.entity';
import { CodigoActivacionEntity } from '../../codigos-activacion/infraestructura/codigo-activacion.entity';
import { RepositorioCodigosActivacionTypeorm } from '../../codigos-activacion/infraestructura/repositorio-codigos-activacion-typeorm';
import {
  RepositoriosTransaccion,
  Transaccion,
} from '../aplicacion/transaccion';

/**
 * Transacción de PostgreSQL (AD tema 7: atomicidad). TypeORM hace COMMIT si
 * el trabajo termina y ROLLBACK si lanza un error.
 */
@Injectable()
export class TransaccionTypeorm extends Transaccion {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccion) => Promise<T>,
  ): Promise<T> {
    // Los repositorios salen de `manager`: con otros, guardarían fuera de la
    // transacción y no se desharían.
    return this.dataSource.transaction((manager) =>
      trabajo({
        usuarios: new RepositorioUsuariosTypeorm(
          manager.getRepository(UsuarioEntity),
        ),
        codigos: new RepositorioCodigosActivacionTypeorm(
          manager.getRepository(CodigoActivacionEntity),
        ),
      }),
    );
  }
}
