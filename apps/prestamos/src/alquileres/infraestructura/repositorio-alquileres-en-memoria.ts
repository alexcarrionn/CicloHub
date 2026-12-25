import { Alquiler } from '../dominio/alquiler';
import {
  AlquileresDeUsuarioEnPeriodo,
  RepositorioAlquileres,
} from '../dominio/repositorio-alquileres';

/** Implementación en memoria para pruebas del servicio de aplicación. */
export class RepositorioAlquileresEnMemoria extends RepositorioAlquileres {
  private readonly alquileres = new Map<string, Alquiler>();

  guardar(alquiler: Alquiler): Promise<void> {
    this.alquileres.set(alquiler.id.value, alquiler);
    return Promise.resolve();
  }

  findFinalizadosDeUsuarioEnPeriodo({
    gestorId,
    usuarioId,
    desde,
    hasta,
  }: AlquileresDeUsuarioEnPeriodo): Promise<Alquiler[]> {
    const desdeMs = desde.getTime();
    const hastaMs = hasta.getTime();
    return Promise.resolve(
      [...this.alquileres.values()].filter((alquiler) => {
        const inicio = alquiler.inicio.getTime();
        return (
          alquiler.gestorId === gestorId &&
          alquiler.usuarioId === usuarioId &&
          alquiler.fin !== null &&
          inicio >= desdeMs &&
          inicio < hastaMs
        );
      }),
    );
  }

  todas(): Alquiler[] {
    return [...this.alquileres.values()];
  }
}
