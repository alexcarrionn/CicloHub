import { RepositorioEstaciones } from '../../estaciones/dominio/repositorio-estaciones';
import { RepositorioBicicletas } from '../dominio/repositorio-bicicletas';
import { RepositorioHistorialBicicletas } from '../dominio/repositorio-historial-bicicletas';
import { RegistroEventosProcesados } from './registro-eventos-procesados';
import { RegistroOutboxTransaccional } from './registro-outbox-transaccional';

/** Repositorios que guardan dentro de la misma transacción. */
export interface RepositoriosTransaccion {
  bicicletas: RepositorioBicicletas;
  estaciones: RepositorioEstaciones;
  /** Estaciones por las que pasa cada bici (E3-132). */
  historial: RepositorioHistorialBicicletas;
  outbox: RegistroOutboxTransaccional;
  eventosProcesados: RegistroEventosProcesados;
}

/**
 * Puerto para hacer varios cambios juntos: se guardan todos o ninguno. Así el
 * servicio no sabe qué base de datos hay debajo.
 */
export abstract class Transaccion {
  /** Si `trabajo` lanza un error, se deshace todo lo que haya guardado. */
  abstract ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccion) => Promise<T>,
  ): Promise<T>;
}
