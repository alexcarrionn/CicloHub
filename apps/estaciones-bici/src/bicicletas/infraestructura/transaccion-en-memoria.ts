import {
  RepositoriosTransaccion,
  Transaccion,
} from '../aplicacion/transaccion';
import { RepositorioHistorialBicicletasEnMemoria } from './repositorio-historial-bicicletas-en-memoria';
import { RepositorioOutboxEnMemoria } from './repositorio-outbox-en-memoria';

/**
 * Repositorios para la transacción en memoria. El histórico es opcional para
 * que las pruebas que no lo usan no tengan que crearlo.
 */
export type RepositoriosEnMemoria = Omit<
  RepositoriosTransaccion,
  'historial' | 'outbox'
> &
  Partial<Pick<RepositoriosTransaccion, 'historial' | 'outbox'>>;

/** Para las pruebas, con repositorios en memoria. No deshace los cambios. */
export class TransaccionEnMemoria extends Transaccion {
  private readonly repositorios: RepositoriosTransaccion;

  constructor({ historial, outbox, ...resto }: RepositoriosEnMemoria) {
    super();
    this.repositorios = {
      ...resto,
      historial: historial ?? new RepositorioHistorialBicicletasEnMemoria(),
      outbox: outbox ?? new RepositorioOutboxEnMemoria(),
    };
  }

  ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccion) => Promise<T>,
  ): Promise<T> {
    return trabajo(this.repositorios);
  }
}
