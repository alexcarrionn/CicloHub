import { BicicletaAlquilable } from '../dominio/bicicleta-alquilable';
import { RepositorioBicicletasAlquilables } from '../dominio/repositorio-bicicletas-alquilables';

/** Implementación en memoria de la proyección local de bicicletas. */
export class RepositorioBicicletasAlquilablesEnMemoria extends RepositorioBicicletasAlquilables {
  private readonly bicicletas = new Map<string, BicicletaAlquilable>();

  crearSiNoExiste(bicicleta: BicicletaAlquilable): Promise<void> {
    if (!this.bicicletas.has(bicicleta.id.value)) {
      this.bicicletas.set(bicicleta.id.value, bicicleta);
    }
    return Promise.resolve();
  }

  guardar(bicicleta: BicicletaAlquilable): Promise<void> {
    this.bicicletas.set(bicicleta.id.value, bicicleta);
    return Promise.resolve();
  }

  findByIdDeGestorParaModificar(
    bicicletaId: string,
    gestorId: string,
  ): Promise<BicicletaAlquilable | null> {
    const bicicleta = this.bicicletas.get(bicicletaId);
    return Promise.resolve(bicicleta?.gestorId === gestorId ? bicicleta : null);
  }
}
