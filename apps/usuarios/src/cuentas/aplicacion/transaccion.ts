import { RepositorioUsuarios } from '../../autenticacion/dominio/repositorio-usuarios';
import { RepositorioCodigosActivacion } from '../../codigos-activacion/dominio/repositorio-codigos-activacion';

/** Repositorios que guardan dentro de la misma transacción. */
export interface RepositoriosTransaccion {
  usuarios: RepositorioUsuarios;
  codigos: RepositorioCodigosActivacion;
}

/**
 * Puerto para hacer varios cambios juntos: se guardan todos o ninguno
 * (atomicidad, AD tema 7). Así el servicio no sabe qué base de datos hay
 * debajo. Sigue el mismo patrón que la `Transaccion` de estaciones-bici.
 */
export abstract class Transaccion {
  /** Si `trabajo` lanza un error, se deshace todo lo que haya guardado. */
  abstract ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccion) => Promise<T>,
  ): Promise<T>;
}
