import {
  RepositoriosTransaccionAlquileres,
  TransaccionAlquileres,
} from '../aplicacion/transaccion-alquileres';

/** Transacción directa para pruebas unitarias con repositorios en memoria. */
export class TransaccionAlquileresEnMemoria extends TransaccionAlquileres {
  constructor(
    private readonly repositorios: RepositoriosTransaccionAlquileres,
  ) {
    super();
  }

  ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccionAlquileres) => Promise<T>,
  ): Promise<T> {
    return trabajo(this.repositorios);
  }
}
