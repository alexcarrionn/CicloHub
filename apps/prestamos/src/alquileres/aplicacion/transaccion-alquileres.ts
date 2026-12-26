import { RepositorioAlquileres } from '../dominio/repositorio-alquileres';
import { RepositorioBicicletasAlquilables } from '../dominio/repositorio-bicicletas-alquilables';
import { RepositorioLimitesUso } from '../dominio/repositorio-limites-uso';
import { RegistroEventosProcesados } from './registro-eventos-procesados';
import { RegistroOutboxAlquileres } from './registro-outbox-alquileres';

/** Puertos que participan en la operación de inicio de alquiler. */
export interface RepositoriosTransaccionAlquileres {
  alquileres: RepositorioAlquileres;
  bicicletas: RepositorioBicicletasAlquilables;
  limitesUso: RepositorioLimitesUso;
  outbox: RegistroOutboxAlquileres;
  eventosProcesados: RegistroEventosProcesados;
}

/** Puerto para agrupar la lectura y creación del alquiler en una transacción. */
export abstract class TransaccionAlquileres {
  abstract ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccionAlquileres) => Promise<T>,
  ): Promise<T>;
}
