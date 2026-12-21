import {
  RepositoriosTransaccion,
  Transaccion,
} from '../aplicacion/transaccion';
import { RegistroOutboxEnMemoria } from './registro-outbox-en-memoria';

/** El Outbox es opcional para que las pruebas que no lo miran no lo creen. */
export type RepositoriosEnMemoria = Omit<RepositoriosTransaccion, 'outbox'> &
  Partial<Pick<RepositoriosTransaccion, 'outbox'>>;

/** Para las pruebas, con repositorios en memoria. No deshace los cambios. */
export class TransaccionEnMemoria extends Transaccion {
  private readonly repositorios: RepositoriosTransaccion;

  constructor({ outbox, ...resto }: RepositoriosEnMemoria) {
    super();
    this.repositorios = {
      ...resto,
      outbox: outbox ?? new RegistroOutboxEnMemoria(),
    };
  }

  ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccion) => Promise<T>,
  ): Promise<T> {
    return trabajo(this.repositorios);
  }
}
