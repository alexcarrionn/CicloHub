import { RepositorioEstaciones } from '../dominio/repositorio-estaciones';
import { TransaccionEstaciones } from '../aplicacion/transaccion-estaciones';

/** Para las pruebas, con el repositorio en memoria. No deshace los cambios. */
export class TransaccionEstacionesEnMemoria extends TransaccionEstaciones {
  constructor(private readonly estaciones: RepositorioEstaciones) {
    super();
  }

  ejecutar<T>(
    trabajo: (estaciones: RepositorioEstaciones) => Promise<T>,
  ): Promise<T> {
    return trabajo(this.estaciones);
  }
}
