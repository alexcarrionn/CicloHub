import { Injectable } from '@nestjs/common';
import { MensajeOutboxEntity } from '@app/persistencia';
import { DataSource } from 'typeorm';
import { RepositorioUsuariosTypeorm } from '../../autenticacion/infraestructura/repositorio-usuarios-typeorm';
import { UsuarioEntity } from '../../autenticacion/infraestructura/usuario.entity';
import {
  RepositoriosTransaccion,
  Transaccion,
} from '../aplicacion/transaccion';
import { GestorEntity } from './gestor.entity';
import { RegistroOutboxTypeorm } from './registro-outbox-typeorm';
import { RepositorioGestoresTypeorm } from './repositorio-gestores-typeorm';
import { RepositorioSolicitudesAltaTypeorm } from './repositorio-solicitudes-alta-typeorm';
import { SolicitudAltaEntity } from './solicitud-alta.entity';

/** Transacción de PostgreSQL. TypeORM la confirma o la deshace al terminar. */
@Injectable()
export class TransaccionTypeorm extends Transaccion {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccion) => Promise<T>,
  ): Promise<T> {
    // Los repositorios salen de `manager`: con otros, guardarían por su cuenta
    return this.dataSource.transaction((manager) =>
      trabajo({
        solicitudes: new RepositorioSolicitudesAltaTypeorm(
          manager.getRepository(SolicitudAltaEntity),
        ),
        gestores: new RepositorioGestoresTypeorm(
          manager.getRepository(GestorEntity),
        ),
        usuarios: new RepositorioUsuariosTypeorm(
          manager.getRepository(UsuarioEntity),
        ),
        outbox: new RegistroOutboxTypeorm(
          manager.getRepository(MensajeOutboxEntity),
        ),
      }),
    );
  }
}
