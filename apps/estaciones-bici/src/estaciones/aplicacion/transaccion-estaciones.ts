import { RepositorioEstaciones } from '../dominio/repositorio-estaciones';

/**
 * Puerto para leer y guardar una estación dentro de una transacción (E3-109).
 * Con `findByIdDeGestorParaModificar` la estación queda bloqueada hasta el
 * final: así editarla o darla de baja no pisa a un alta o una entrega de bici
 * que la esté cambiando a la vez.
 */
export abstract class TransaccionEstaciones {
  /** Si `trabajo` lanza un error, se deshace todo lo que haya guardado. */
  abstract ejecutar<T>(
    trabajo: (estaciones: RepositorioEstaciones) => Promise<T>,
  ): Promise<T>;
}
