import { RepositorioUsuarios } from '../../autenticacion/dominio/repositorio-usuarios';
import { RepositorioGestores } from '../dominio/repositorio-gestores';
import { RepositorioSolicitudesAlta } from '../dominio/repositorio-solicitudes-alta';
import { RegistroOutbox } from './registro-outbox';

/** Repositorios que guardan dentro de la misma transacción. */
export interface RepositoriosTransaccion {
  solicitudes: RepositorioSolicitudesAlta;
  gestores: RepositorioGestores;
  usuarios: RepositorioUsuarios;
  /** Los eventos se guardan con el cambio: o los dos o ninguno. */
  outbox: RegistroOutbox;
}

/**
 * Puerto para hacer varios cambios juntos: se guardan todos o ninguno. Al
 * autorizar, la solicitud, el gestor, su usuario y el evento `GestorAutorizado`
 * no pueden quedar a medias.
 */
export abstract class Transaccion {
  /** Si `trabajo` lanza un error, se deshace todo lo que haya guardado. */
  abstract ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccion) => Promise<T>,
  ): Promise<T>;
}
