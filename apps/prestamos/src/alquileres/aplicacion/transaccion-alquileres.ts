import { RepositorioAlquileres } from '../dominio/repositorio-alquileres';
import { RepositorioBicicletasAlquilables } from '../dominio/repositorio-bicicletas-alquilables';
import { RepositorioLimitesUso } from '../dominio/repositorio-limites-uso';

/** Puertos que participan en la operación de inicio de alquiler. */
export interface RepositoriosTransaccionAlquileres {
  alquileres: RepositorioAlquileres;
  bicicletas: RepositorioBicicletasAlquilables;
  limitesUso: RepositorioLimitesUso;
}

/** Puerto para agrupar la lectura y creación del alquiler en una transacción. */
export abstract class TransaccionAlquileres {
  abstract ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccionAlquileres) => Promise<T>,
  ): Promise<T>;
}
