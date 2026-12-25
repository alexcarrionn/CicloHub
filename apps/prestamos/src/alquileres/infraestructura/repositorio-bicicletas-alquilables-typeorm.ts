import { Repository } from 'typeorm';
import { BicicletaAlquilable } from '../dominio/bicicleta-alquilable';
import { RepositorioBicicletasAlquilables } from '../dominio/repositorio-bicicletas-alquilables';
import { BicicletaAlquilableEntity } from './bicicleta-alquilable.entity';
import { BicicletaAlquilablePersistenciaMapper } from './bicicleta-alquilable-persistencia.mapper';

/** Acceso a la copia local; el bloqueo vive hasta que finaliza la transacción. */
export class RepositorioBicicletasAlquilablesTypeorm extends RepositorioBicicletasAlquilables {
  constructor(private readonly tabla: Repository<BicicletaAlquilableEntity>) {
    super();
  }

  async findByIdDeGestorParaModificar(
    bicicletaId: string,
    gestorId: string,
  ): Promise<BicicletaAlquilable | null> {
    const fila = await this.tabla.findOne({
      where: { id: bicicletaId, gestorId },
      lock: { mode: 'pessimistic_write' },
    });
    return fila === null
      ? null
      : BicicletaAlquilablePersistenciaMapper.aDominio(fila);
  }
}
