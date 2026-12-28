import { Repository } from 'typeorm';
import { Devolucion } from '../dominio/devolucion';
import { RepositorioDevoluciones } from '../dominio/repositorio-devoluciones';
import { DevolucionPersistenciaMapper as Mapper } from './devolucion-persistencia.mapper';
import { DevolucionEntity } from './devolucion.entity';

/** Intentos de devolución en PostgreSQL. Lo crea la transacción. */
export class RepositorioDevolucionesTypeorm extends RepositorioDevoluciones {
  constructor(private readonly tabla: Repository<DevolucionEntity>) {
    super();
  }

  async save(devolucion: Devolucion): Promise<void> {
    await this.tabla.save(Mapper.aPersistencia(devolucion));
  }

  async findById(intentoId: string): Promise<Devolucion | null> {
    const fila = await this.tabla.findOneBy({ intentoId });
    return fila === null ? null : Mapper.aDominio(fila);
  }

  async findByIdDeGestor(
    intentoId: string,
    gestorId: string,
  ): Promise<Devolucion | null> {
    const fila = await this.tabla.findOneBy({ intentoId, gestorId });
    return fila === null ? null : Mapper.aDominio(fila);
  }

  async remove(intentoId: string): Promise<boolean> {
    const { affected } = await this.tabla.delete({ intentoId });
    return affected === 1;
  }
}
