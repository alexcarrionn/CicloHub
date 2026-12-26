import { Either, left, right } from '@app/shared';
import { Alquiler } from '../dominio/alquiler';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import {
  AlquileresDeUsuarioEnPeriodo,
  RepositorioAlquileres,
} from '../dominio/repositorio-alquileres';

/** Implementación en memoria para pruebas del servicio de aplicación. */
export class RepositorioAlquileresEnMemoria extends RepositorioAlquileres {
  private readonly alquileres = new Map<string, Alquiler>();

  guardar(
    alquiler: Alquiler,
  ): Promise<Either<BicicletaNoDisponibleError, void>> {
    const biciActiva = [...this.alquileres.values()].some(
      (existente) =>
        existente.bicicletaId === alquiler.bicicletaId &&
        existente.fin === null,
    );
    if (biciActiva) {
      return Promise.resolve(left(BicicletaNoDisponibleError.create()));
    }
    this.alquileres.set(alquiler.id.value, alquiler);
    return Promise.resolve(right(undefined));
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
