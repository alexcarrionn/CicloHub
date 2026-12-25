import {
  RepositoriosTransaccionAlquileres,
  TransaccionAlquileres,
} from '../aplicacion/transaccion-alquileres';
import { RepositorioEventosProcesadosEnMemoria } from './repositorio-eventos-procesados-en-memoria';
import { RegistroOutboxAlquileresEnMemoria } from './registro-outbox-alquileres-en-memoria';

type RepositoriosOpcionales = Omit<
  RepositoriosTransaccionAlquileres,
  'outbox' | 'eventosProcesados'
> &
  Partial<
    Pick<RepositoriosTransaccionAlquileres, 'outbox' | 'eventosProcesados'>
  >;

/** Transacción directa para pruebas unitarias con repositorios en memoria. */
export class TransaccionAlquileresEnMemoria extends TransaccionAlquileres {
  readonly outbox: RegistroOutboxAlquileresEnMemoria;

  private readonly repositorios: RepositoriosTransaccionAlquileres;

  constructor(repositorios: RepositoriosOpcionales) {
    super();
    this.outbox =
      (repositorios.outbox as RegistroOutboxAlquileresEnMemoria | undefined) ??
      new RegistroOutboxAlquileresEnMemoria();
    this.repositorios = {
      ...repositorios,
      outbox: this.outbox,
      eventosProcesados:
        repositorios.eventosProcesados ??
        new RepositorioEventosProcesadosEnMemoria(),
    };
  }

  ejecutar<T>(
    trabajo: (repositorios: RepositoriosTransaccionAlquileres) => Promise<T>,
  ): Promise<T> {
    return trabajo(this.repositorios);
  }
}
