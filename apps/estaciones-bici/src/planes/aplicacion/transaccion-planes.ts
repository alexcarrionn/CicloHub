import { RegistroEventosProcesados } from '../../bicicletas/aplicacion/registro-eventos-procesados';
import { RepositorioPlanes } from '../dominio/repositorio-planes';

/** Repositorios que guardan dentro de la misma transacción. */
export interface RepositoriosPlanes {
  planes: RepositorioPlanes;
  eventosProcesados: RegistroEventosProcesados;
}

/** Puerto para guardar el plan y el evento procesado juntos, o ninguno. */
export abstract class TransaccionPlanes {
  /** Si `trabajo` lanza un error, se deshace todo lo que haya guardado. */
  abstract ejecutar<T>(
    trabajo: (repositorios: RepositoriosPlanes) => Promise<T>,
  ): Promise<T>;
}
