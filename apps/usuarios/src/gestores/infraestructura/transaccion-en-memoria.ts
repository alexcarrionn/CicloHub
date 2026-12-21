import {
  RepositoriosTransaccion,
  Transaccion,
} from '../aplicacion/transaccion';

/** Para las pruebas, con repositorios en memoria. No deshace los cambios. */
export class TransaccionEnMemoria extends Transaccion {
  constructor(private readonly repositorios: RepositoriosTransaccion) {
    super();
  }

  ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccion) => Promise<T>,
  ): Promise<T> {
    return trabajo(this.repositorios);
  }
}
