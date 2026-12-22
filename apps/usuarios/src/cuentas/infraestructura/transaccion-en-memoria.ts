import {
  RepositoriosTransaccion,
  Transaccion,
} from '../aplicacion/transaccion';

/**
 * Transacción para las pruebas unitarias: pasa los repositorios en memoria
 * tal cual. No deshace nada, así que no sirve para probar el ROLLBACK; eso se
 * prueba contra PostgreSQL.
 */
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
