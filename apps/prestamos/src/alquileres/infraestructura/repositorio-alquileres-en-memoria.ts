import { Either, left, right } from '@app/shared';
import { Alquiler } from '../dominio/alquiler';
import { AlquilerActivoError } from '../dominio/errores/alquiler-activo.error';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import {
  AlquilerDeUsuario,
  AlquileresDeUsuarioEnPeriodo,
  RepositorioAlquileres,
} from '../dominio/repositorio-alquileres';

/** Implementación en memoria para pruebas del servicio de aplicación. */
export class RepositorioAlquileresEnMemoria extends RepositorioAlquileres {
  private readonly alquileres = new Map<string, Alquiler>();

  async guardar(
    alquiler: Alquiler,
  ): Promise<Either<BicicletaNoDisponibleError | AlquilerActivoError, void>> {
    if (
      alquiler.estaActivo() &&
      (await this.tieneActivo(alquiler.usuarioId, alquiler.gestorId))
    ) {
      return left(AlquilerActivoError.create());
    }
    const biciActiva = [...this.alquileres.values()].some(
      (existente) =>
        existente.bicicletaId === alquiler.bicicletaId &&
        existente.fin === null,
    );
    if (biciActiva) {
      return left(BicicletaNoDisponibleError.create());
    }
    this.alquileres.set(alquiler.id.value, alquiler);
    return right(undefined);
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

  findActivoDeUsuarioParaModificar({
    alquilerId,
    usuarioId,
    gestorId,
  }: AlquilerDeUsuario): Promise<Alquiler | null> {
    const alquiler = this.alquileres.get(alquilerId);
    const encontrado =
      alquiler !== undefined &&
      alquiler.usuarioId === usuarioId &&
      alquiler.gestorId === gestorId &&
      alquiler.estaActivo();
    return Promise.resolve(encontrado ? alquiler : null);
  }

  actualizar(alquiler: Alquiler): Promise<void> {
    this.alquileres.set(alquiler.id.value, alquiler);
    return Promise.resolve();
  }

  todas(): Alquiler[] {
    return [...this.alquileres.values()];
  }

  tieneActivo(usuarioId: string, gestorId: string): Promise<boolean> {
    return Promise.resolve(
      [...this.alquileres.values()].some(
        (existente) =>
          existente.usuarioId === usuarioId &&
          existente.gestorId === gestorId &&
          existente.estaActivo(),
      ),
    );
  }
}
